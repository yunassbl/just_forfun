import { logMessage } from "./_lib/errorLog.js";
import dotenv from "dotenv";
import { checkRateLimit } from "./_lib/rateLimit.js";
import { readJsonBody } from "./_lib/readJsonBody.js";

dotenv.config();

const setCount = 5;
const numbersPerSet = 6;

const COMMENTS = [
  "이 조합, 왠지 자꾸 눈에 밟혀.",
  "고민 말고 첫 느낌으로 가보자.",
  "숫자들끼리 사이가 좋아 보여.",
  "꿈에서 본 것 같기도 하고?",
  "커피 한 잔 값의 설렘이야.",
  "별생각 없이 뽑았는데 예쁘게 나왔어.",
  "오늘 기분이랑 잘 어울리는 번호야.",
  "토닥토닥, 이번엔 너로 정했다.",
  "친구한테 자랑하기 좋은 조합이야.",
  "괜히 한 번 더 쳐다보게 되네.",
  "지갑에 넣어두면 든든할 것 같아.",
  "왜인지는 묻지 마, 그냥 느낌이야.",
  "살짝 엉뚱한데 그게 매력이야.",
  "마지막까지 고민하다 넣은 조합이야.",
  "재미로 보기 딱 좋은 번호야.",
];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  let rl;
  try {
    const body = await readJsonBody(req);
    const { game = "lotto" } = body;
    if (game !== "lotto" && game !== "pension") {
      return res.status(400).json({ error: "복권 종류를 다시 골라줘." });
    }

    let draw;
    if (game === "pension") {
      const groups = normalizePensionGroups(body.groupCandidates ?? body.groups);
      const digits = normalizeDigitCandidates(body.digitCandidates);
      const combinations = digits.reduce((total, items) => total * items.length, groups.length);
      if (digits.length !== 6 || combinations < setCount) {
        return res.status(400).json({ error: "연금복권 조와 자리별 숫자 후보를 확인해줘." });
      }
      draw = () => ({ group: pick(groups), number: digits.map(pick).join("") });
    } else {
      const candidates = normalizeNumbers(body.candidates);
      // 후보가 7개는 있어야 서로 다른 5세트를 만들 수 있다.
      if (candidates.length <= numbersPerSet) {
        return res.status(400).json({ error: "1~45 사이의 서로 다른 후보 숫자가 7개 이상 필요해." });
      }
      draw = () => ({ numbers: shuffle(candidates).slice(0, numbersPerSet).sort((a, b) => a - b) });
    }

    rl = await checkRateLimit(req, {
      route: game === "pension" ? "pensionRecommend" : "lottoRecommend",
      dailyLimit: 1,
      keepAnswer: true,
    });
    if (rl.answer) return res.status(200).json(rl.answer);
    if (!rl.allowed) {
      return res.status(rl.status).json({ error: rl.message, reason: rl.reason });
    }
    return res.status(200).json(await rl.keep({ game, sets: makeSets(draw) }));
  } catch (err) {
    console.error("[lottoRecommend] 실패:", logMessage(err));
    await rl?.refund();
    return res.status(502).json({ error: "번호를 만들지 못했어.", reason: "upstream" });
  }
}

function makeSets(draw) {
  const unique = new Map();
  while (unique.size < setCount) {
    const set = draw();
    unique.set(JSON.stringify(set), set);
  }
  const comments = shuffle(COMMENTS);
  return [...unique.values()].map((set, index) => ({ ...set, comment: comments[index] }));
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle(items) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function normalizeNumbers(values) {
  if (!Array.isArray(values)) return [];
  const numbers = values
    .filter((n) => typeof n === "number" || typeof n === "string")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 45);
  return [...new Set(numbers)];
}

function normalizePensionGroups(groups) {
  if (!Array.isArray(groups)) return [];
  return [
    ...new Set(
      groups
        .map((group) => String(group).trim())
        .filter((group) => /^[1-5]$/.test(group))
    ),
  ];
}

function normalizeDigitCandidates(digitCandidates) {
  if (!Array.isArray(digitCandidates)) return [];

  return digitCandidates.slice(0, 6).map((items) => [
    ...new Set(
      (Array.isArray(items) ? items : [])
        .map((digit) => String(digit).trim())
        .filter((digit) => /^\d$/.test(digit))
    ),
  ]);
}
