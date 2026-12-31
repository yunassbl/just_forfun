import { logMessage } from "./_lib/errorLog.js";
import { checkRateLimit } from "./_lib/rateLimit.js";

const STATS_URL = "https://www.dhlottery.co.kr/lt645/selectLt645NoStats.do";
const EPSD_URL = "https://www.dhlottery.co.kr/lt645/selectLtEpsdInfo.do";
const DETAIL_URL = "https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do";
const PENSION_URL = "https://www.dhlottery.co.kr/pt720/selectPstPt720WnList.do";
const MAX_RANGE = 1500;
const CACHE_TTL = 1000 * 60 * 10; // 10분
const PENSION_CACHE_TTL = 1000 * 60 * 60 * 24; // 24시간
let latestRoundCache = { value: null, timestamp: 0 };
let pensionStatsCache = { value: null, timestamp: 0 };
const DEFAULT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json,text/plain,*/*",
};

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-store", headers: DEFAULT_HEADERS, signal: AbortSignal.timeout(6000) });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`동행복권 API 오류 (${res.status})`);
  }
  if (!text || text.trim().startsWith("<")) {
    throw new Error("동행복권 응답이 JSON이 아니에요.");
  }
  return JSON.parse(text);
}

async function fetchStats(start, end) {
  const params = new URLSearchParams();
  if (Number.isInteger(start)) params.set("srchStrLtEpsd", start);
  if (Number.isInteger(end)) params.set("srchEndLtEpsd", end);
  params.set("srchBnsYn", "N");
  const url = `${STATS_URL}?${params.toString()}`;
  const data = await fetchJson(url);
  const result = data?.data?.result;
  if (!Array.isArray(result) || !result.length) {
    throw new Error("번호 통계를 불러오지 못했어요.");
  }
  const stats = result
    .map((item) => ({ number: Number(item.wnNo), count: Number(item.cnt) }))
    .filter(({ number, count }) => Number.isInteger(number) && number >= 1 && number <= 45 &&
      Number.isInteger(count) && count >= 0)
    .sort((a, b) => b.count - a.count || a.number - b.number);
  if (!stats.length) throw new Error("유효한 통계 없음");
  return stats;
}

async function fetchLatestResult(round) {
  const data = await fetchJson(`${DETAIL_URL}?ltEpsd=${round}`);
  const entry = data?.data?.list?.[0];
  const numbers = Array.from({ length: 6 }, (_, i) => Number(entry?.[`tm${i + 1}WnNo`]));
  const bonus = Number(entry?.bnsWnNo);
  const all = [...numbers, bonus];
  if (!entry?.ltEpsd || new Set(all).size !== 7 ||
      !all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45)) {
    throw new Error("최신 당첨번호를 불러오지 못했어요.");
  }
  return { round: entry.ltEpsd, date: entry.ltRflYmd, numbers, bonus };
}

function buildResponse({ start, end, stats }, limit) {
  const responseBody = {
    start,
    end,
    total: stats.length,
    draws: [],
    stats,
  };

  if (limit && Number.isInteger(limit) && limit > 0) {
    responseBody.statsTop = stats.slice(0, limit);
  }
  return responseBody;
}

async function fetchLatestRoundNo() {
  if (
    latestRoundCache.value &&
    Date.now() - latestRoundCache.timestamp < CACHE_TTL
  ) {
    return latestRoundCache.value;
  }
  try {
    const data = await fetchJson(EPSD_URL);
    const entry = data?.data?.list?.[0];
    if (!Number.isSafeInteger(Number(entry?.ltEpsd)) || Number(entry.ltEpsd) < 1) {
      throw new Error("최신 회차 데이터를 해석하지 못했어요.");
    }
    latestRoundCache = { value: Number(entry.ltEpsd), timestamp: Date.now() };
    return latestRoundCache.value;
  } catch (err) {
    console.warn("[lottoHistory] 최신 회차 조회 실패:", logMessage(err));
    return latestRoundCache.value || null;
  }
}

function normalizePensionEntry(entry) {
  const number = String(entry?.wnRnkVl ?? "");
  const bonus = String(entry?.bnsRnkVl ?? "");

  return {
    round: Number(entry?.psltEpsd),
    date: String(entry?.psltRflYmd || ""),
    group: String(entry?.wnBndNo || ""),
    number: number && number.padStart(6, "0"),
    bonus: bonus && bonus.padStart(6, "0"),
  };
}

function buildPensionDigitFrequency(draws) {
  const digitCounts = Array.from({ length: 6 }, () =>
    Array.from({ length: 10 }, (_, digit) => ({ digit: String(digit), count: 0 }))
  );

  draws.forEach((draw) => {
    [draw.number, draw.bonus].forEach((value) => {
      if (!/^\d{6}$/.test(value)) return;
      value.split("").forEach((digit, index) => {
        digitCounts[index][Number(digit)].count += 1;
      });
    });
  });

  return digitCounts.map((positionCounts) =>
    positionCounts
      .slice()
      .sort((a, b) => b.count - a.count || Number(a.digit) - Number(b.digit))
  );
}

function buildPensionGroupFrequency(draws) {
  const groupCounts = ["1", "2", "3", "4", "5"].map((group) => ({ group, count: 0 }));

  draws.forEach((draw) => {
    const found = groupCounts.find((item) => item.group === draw.group);
    if (found) found.count += 1;
  });

  return groupCounts.sort((a, b) => b.count - a.count || Number(a.group) - Number(b.group));
}

async function fetchPensionStats() {
  if (
    pensionStatsCache.value &&
    Date.now() - pensionStatsCache.timestamp < PENSION_CACHE_TTL
  ) {
    return pensionStatsCache.value;
  }

  const data = await fetchJson(`${PENSION_URL}?_=${Date.now()}`);
  const result = data?.data?.result;
  if (!Array.isArray(result) || !result.length) {
    if (pensionStatsCache.value) return pensionStatsCache.value;
    throw new Error("연금복권 통계를 불러오지 못했어요.");
  }

  const draws = result
    .map(normalizePensionEntry)
    .filter((entry) => entry.round && entry.group && /^\d{6}$/.test(entry.number));

  if (!draws.length) {
    if (pensionStatsCache.value) return pensionStatsCache.value;
    throw new Error("연금복권 데이터를 해석하지 못했어요.");
  }

  const payload = {
    type: "pension",
    total: draws.length,
    latest: draws[0],
    groupFrequency: buildPensionGroupFrequency(draws),
    digitFrequency: buildPensionDigitFrequency(draws),
  };

  pensionStatsCache = { value: payload, timestamp: Date.now() };
  return payload;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  let rl;
  try {
    const params = new URL(req.url, "http://localhost").searchParams;
    const type = params.get("type") || "lotto";
    const start = Number(params.get("start") || 1);
    const end = params.get("end") ? Number(params.get("end")) : null;
    const limit = params.get("limit") ? Number(params.get("limit")) : null;
    if (!["lotto", "pension"].includes(type) ||
        !Number.isSafeInteger(start) || start < 1 ||
        (end !== null && (!Number.isSafeInteger(end) || end < start || end - start >= MAX_RANGE)) ||
        (limit !== null && (!Number.isSafeInteger(limit) || limit < 1))) {
      return res.status(400).json({ error: "복권 종류와 조회 범위를 다시 확인해줘." });
    }

    rl = await checkRateLimit(req, {
      route: type === "pension" ? "pensionHistory" : "lottoHistory",
      failOpen: true,
    });
    if (!rl.allowed) {
      return res.status(rl.status).json({ error: rl.message, reason: rl.reason });
    }
    if (type === "pension") {
      return res.status(200).json(await fetchPensionStats());
    }

    const resolvedEnd = end ?? await fetchLatestRoundNo();
    if (!resolvedEnd) throw new Error("최신 회차 없음");
    if (resolvedEnd < start || resolvedEnd - start >= MAX_RANGE) {
      return res.status(400).json({ error: `조회할 회차 범위를 확인해줘. 한 번에 최대 ${MAX_RANGE}회까지 가능해.` });
    }

    const stats = await fetchStats(start, resolvedEnd);
    const responseBody = buildResponse({ start, end: resolvedEnd, stats }, limit);
    try {
      responseBody.latest = await fetchLatestResult(resolvedEnd);
    } catch (err) {
      console.warn("[lottoHistory] 최신 당첨번호 조회 실패:", logMessage(err));
      responseBody.latest = null;
      responseBody.latestError = "최신 당첨번호를 불러오지 못했어. 잠시 후 다시 확인해줘.";
    }
    return res.status(200).json(responseBody);
  } catch (err) {
    console.error("[lottoHistory] 실패:", logMessage(err));
    await rl?.refund();
    return res.status(502).json({ error: "복권 통계를 불러오지 못했어. 잠시 후 다시 해줘.", reason: "upstream" });
  }
}
