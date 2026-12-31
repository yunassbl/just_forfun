import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import { redisErrorCode } from "./errorLog.js";

export const APP_PREFIX = "just_forfun";
const BURST_PER_MINUTE = 10;
export const IP_DAILY_LIMIT = 30;
const GPT_DAILY_LIMIT = 300; // 모든 사용자를 합친 하루 GPT 호출 상한
export const DAY_TTL_SEC = 60 * 60 * 48;
const PENDING_TTL_SEC = 30; // 외부 API 제한 시간을 다 써도 남는 길이
const ANSWER_WAIT_MS = 20000;
const PENDING = "pending:";

// 아래 셋은 Redis 안에서 한 번에 실행되어 확인과 기록 사이에 다른 요청이 끼어들지 못한다.
// KEYS[1]은 답변 보관함, 나머지 KEYS는 횟수를 세는 모음이다. SDK가 같은 명령을 다시 보내도 결과가 같다.

// 보관한 답변이나 만드는 중이라는 표시가 있으면 돌려주고, 없으면 한도를 전부 확인한 뒤에만 횟수를 올린다.
// ARGV: 내 표시, 표시를 남길 시간(0이면 안 남김), 모음마다 [번호, 한도, 다 찼을 때 이유(skip이면 그것만 빼고 통과)]
const RESERVE = `
local saved = redis.call("GET", KEYS[1])
if saved and saved ~= ARGV[1] then return {"saved", saved} end
local skipped = 0
for i = 2, #KEYS do
  local id, limit, reason = ARGV[i * 3 - 3], tonumber(ARGV[i * 3 - 2]), ARGV[i * 3 - 1]
  if redis.call("SISMEMBER", KEYS[i], id) == 0 and redis.call("SCARD", KEYS[i]) >= limit then
    if reason ~= "skip" then return {reason, 0} end
    skipped = i
  end
end
for i = 2, #KEYS do
  if i ~= skipped then
    redis.call("SADD", KEYS[i], ARGV[i * 3 - 3])
    redis.call("EXPIRE", KEYS[i], ${DAY_TTL_SEC})
  end
end
if ARGV[2] ~= "0" then redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[2]) end
return {"allowed", skipped}`;

// 먼저 저장된 답변이 있으면 그것을 돌려준다. 늦게 끝난 요청이 덮어쓰지 않고, 같은 기기의 화면은 모두 같은 답변을 본다.
const SAVE = `
local saved = redis.call("GET", KEYS[1])
if saved and string.sub(saved, 1, ${PENDING.length}) ~= "${PENDING}" then return saved end
redis.call("SET", KEYS[1], ARGV[1], "EXAT", ARGV[2])
return ARGV[1]`;

// 이번 요청이 남긴 표시와 횟수만 지운다.
const UNDO = `
if redis.call("GET", KEYS[1]) == ARGV[1] then redis.call("DEL", KEYS[1]) end
for i = 2, #KEYS do redis.call("SREM", KEYS[i], ARGV[i]) end`;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES = {
  burst: "요청이 너무 빨라. 잠깐만 쉬었다가 다시 해줘.",
  daily: "오늘 사용 횟수를 다 썼어. 내일 다시 해줘.",
  // 이 기기가 쓴 것이 아니라서 화면은 오늘을 잠그지 않는다.
  network: "이 인터넷에서는 오늘 쓸 수 있는 만큼 다 썼어. 와이파이나 LTE로 바꾸면 다시 할 수 있어!",
  busy: "오늘은 놀러 온 사람이 많아서 준비한 답변이 다 떨어졌어. 내일 다시 와!",
  unavailable: "지금 잠깐 점검 중이야. 조금 있다가 다시 해줘.",
  upstream: "답변을 받지 못했어.",
};
const STATUS = { burst: 429, daily: 429, network: 429, busy: 429, unavailable: 503, upstream: 502 };

let redis;

function getHeader(req, name) {
  const headers = req?.headers;
  if (!headers) return "";
  if (typeof headers.get === "function") return headers.get(name) || "";
  const value = headers[name.toLowerCase()] || "";
  return Array.isArray(value) ? value[0] || "" : value;
}

export function getClientIp(req) {
  const forwarded = getHeader(req, "x-forwarded-for").split(",")[0].trim();
  return forwarded || getHeader(req, "x-real-ip") || req?.socket?.remoteAddress || "unknown";
}

export function getDeviceId(req) {
  const id = getHeader(req, "x-device-id");
  return UUID_RE.test(id) ? id.toLowerCase() : `ip-${getClientIp(req)}`;
}

export function getKstDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(now);
}

export function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  redis ??= new Redis({
    url,
    token,
    retry: { retries: 1, backoff: () => 100 },
    signal: () => AbortSignal.timeout(2000), // 반드시 함수로. 값으로 넘기면 abort가 정상 응답처럼 돌아옴
  });
  return redis;
}

export const isDeployed = () => ["production", "preview"].includes(process.env.VERCEL_ENV);
const nothing = async () => {};
const allow = ({ refund = nothing, keep = async (answer) => answer, gpt = true } = {}) =>
  ({ allowed: true, refund, keep, gpt });
export const deny = (reason) => ({
  allowed: false,
  reason,
  status: STATUS[reason],
  message: MESSAGES[reason],
});

// 답변은 객체로, 만드는 중이라는 표시는 문자열로 저장한다.
const isPending = (saved) => typeof saved === "string";

// 새로고침한 기기가 다시 요청하면, 먼저 보낸 요청이 만드는 답변을 기다렸다가 받는다.
async function waitForAnswer(client, key) {
  const deadline = Date.now() + ANSWER_WAIT_MS;
  while (true) {
    const saved = await client.get(key);
    if (!isPending(saved)) return saved; // 먼저 보낸 요청이 실패했으면 null
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
}

// failOpen: Upstash가 죽었을 때 통과시킬지. 돈 드는 GPT 라우트는 false.
// gptOptional: 전체 GPT 횟수가 다 차도 gpt: false로 통과시킬지.
// keepAnswer: 답변을 자정까지 보관해서 같은 기기가 다시 요청하면 answer로 돌려줄지. 하루 한 번인 메뉴에만 쓴다.
// 답변을 만들었으면 keep(answer)이 돌려주는 답변을 보여주고, 실패했으면 refund()로 횟수를 돌려준다.
export async function checkRateLimit(req, {
  route, dailyLimit, failOpen = false, usesGpt = false, gptOptional = false, keepAnswer = false,
}) {
  const onOutage = () => (failOpen ? allow() : deny("unavailable"));
  let cancel = nothing;
  try {
    const client = getRedis();
    if (!client) {
      if (!isDeployed()) return allow(); // 로컬 개발
      console.error("[rateLimit] Upstash 환경변수 없음");
      return onOutage();
    }

    const ip = getClientIp(req);
    const minute = Math.floor(Date.now() / 60000);
    const burstKey = `${APP_PREFIX}:burst:${route}:${ip}:${minute}`;
    const [burstCount] = await client.multi().incr(burstKey).expire(burstKey, 120).exec();
    if (burstCount > BURST_PER_MINUTE) return deny("burst");
    if (!dailyLimit) return allow();

    const requestId = randomUUID();
    const deviceId = getDeviceId(req);
    const date = getKstDate();
    const used = `${APP_PREFIX}:used`;
    const answerKey = `${APP_PREFIX}:answer:${route}:${date}:${deviceId}`;
    const mark = PENDING + requestId;
    // 기기 번호가 없으면 같은 IP의 다른 사람에게 답변이 갈 수 있어 보관하지 않는다.
    const keeps = keepAnswer && !deviceId.startsWith("ip-");
    // 답변을 보관하는 메뉴는 보관함이 기기별 횟수를 대신하고 IP 횟수는 기기 수로 센다.
    // 한 번 센 기기는 답변을 못 받았어도 빼지 않는다. 그사이 IP 한도가 차도 그 기기는 다시 받을 수 있어야 한다.
    const ipKey = `${used}:${route}:${date}:ip:${ip}`;
    const personal = keeps
      ? [[ipKey, deviceId, IP_DAILY_LIMIT, "network"]]
      : [
          [ipKey, requestId, IP_DAILY_LIMIT, "network"],
          [`${used}:${route}:${date}:device:${deviceId}`, requestId, dailyLimit, "daily"],
        ];
    const total = [`${used}:gpt:${date}`, requestId, GPT_DAILY_LIMIT, gptOptional ? "skip" : "busy"];
    const counts = usesGpt ? [...personal, total] : personal;
    const keysOf = (list) => [answerKey, ...list.map(([key]) => key)];

    const giveBack = async (list) => {
      const mine = list.filter(([, id]) => id === requestId); // 기기 번호로 센 것은 돌려주지 않는다.
      try {
        await client.eval(UNDO, keysOf(mine), [mark, ...mine.map(([, id]) => id)]);
      } catch (err) {
        console.error("[rateLimit] 횟수를 돌려주지 못함:", redisErrorCode(err));
      }
    };
    // 답변이 실패해도 OpenAI 비용은 이미 나갔을 수 있어 전체 횟수는 돌려주지 않는다.
    const refund = () => giveBack(personal);

    const keep = async (answer) => {
      if (!keeps) return answer;
      try {
        return await client.eval(SAVE, [answerKey], [answer, Date.parse(`${date}T24:00:00+09:00`) / 1000]);
      } catch (err) {
        console.error("[rateLimit] 답변을 보관하지 못함:", redisErrorCode(err));
        return answer;
      }
    };

    cancel = () => giveBack(counts);
    const [state, value] = await client.eval(RESERVE, keysOf(counts),
      [mark, keeps ? PENDING_TTL_SEC : 0, ...counts.flatMap(([, ...rule]) => rule)]);
    cancel = nothing; // 결과를 받았으니 뒤에서 오류가 나도 되돌릴 것이 없다.

    if (state === "saved") {
      const answer = isPending(value) ? await waitForAnswer(client, answerKey) : value;
      return answer ? { allowed: false, answer } : deny("upstream");
    }
    return state === "allowed" ? allow({ refund, keep, gpt: value === 0 }) : deny(state);
  } catch (err) {
    console.error("[rateLimit] Upstash 오류:", redisErrorCode(err));
    await cancel(); // 응답만 못 받고 횟수는 기록됐을 수 있다.
    return onOutage();
  }
}
