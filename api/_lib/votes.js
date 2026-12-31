import { redisErrorCode } from "./errorLog.js";
import {
  APP_PREFIX, DAY_TTL_SEC, IP_DAILY_LIMIT, deny, getClientIp, getDeviceId, getRedis, isDeployed,
} from "./rateLimit.js";

// 한 기기는 하루에 한 표다. 이미 고른 기기가 다시 보내면 처음 고른 답을 돌려줘서, 새로고침하거나 응답을 못 받아도 표가 늘지 않는다.
// KEYS: 왼쪽 표, 오른쪽 표, 이 IP에서 온 기기. ARGV: 기기, 고른 쪽(1 또는 2), IP 한도
const VOTE = `
local mine
for side = 1, 2 do
  if redis.call("SISMEMBER", KEYS[side], ARGV[1]) == 1 then mine = side end
end
if not mine then
  if redis.call("SCARD", KEYS[3]) >= tonumber(ARGV[3]) then return {0} end
  mine = tonumber(ARGV[2])
  for _, key in ipairs({KEYS[mine], KEYS[3]}) do
    redis.call("SADD", key, ARGV[1])
    redis.call("EXPIRE", key, ${DAY_TTL_SEC})
  end
end
return {mine, redis.call("SCARD", KEYS[1]), redis.call("SCARD", KEYS[2])}`;

const SIDES = ["a", "b"];

export async function castVote(req, { date, id, choice }) {
  try {
    const client = getRedis();
    if (!client) {
      if (!isDeployed()) return { choice, votes: { a: Number(choice === "a"), b: Number(choice === "b") } }; // 로컬 개발
      console.error("[votes] Upstash 환경변수 없음");
      return deny("unavailable");
    }
    const key = (name) => `${APP_PREFIX}:dilemma:${date}:${id}:${name}`;
    const [mine, a, b] = await client.eval(VOTE, [key("a"), key("b"), key(`ip:${getClientIp(req)}`)],
      [getDeviceId(req), SIDES.indexOf(choice) + 1, IP_DAILY_LIMIT]);
    return mine ? { choice: SIDES[mine - 1], votes: { a, b } } : deny("network");
  } catch (err) {
    console.error("[votes] Upstash 오류:", redisErrorCode(err));
    return deny("unavailable");
  }
}
