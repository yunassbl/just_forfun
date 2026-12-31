import { logMessage } from "./_lib/errorLog.js";
import dotenv from "dotenv";
import { checkRateLimit } from "./_lib/rateLimit.js";
import { readJsonBody } from "./_lib/readJsonBody.js";

dotenv.config();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  let rl;
  try {
    const { query, x, y, radius = 1000, sort = "accuracy" } = await readJsonBody(req);
    if (typeof query !== "string" || !query.trim() || query.length > 80 ||
        !Number.isFinite(x) || Math.abs(x) > 180 || !Number.isFinite(y) || Math.abs(y) > 90 ||
        !Number.isInteger(radius) || radius < 0 || radius > 20000 ||
        !["accuracy", "distance"].includes(sort)) {
      return res.status(400).json({ error: "검색어와 위치 정보를 다시 확인해줘." });
    }

    rl = await checkRateLimit(req, { route: "kakaoSearch", dailyLimit: 10, failOpen: true });
    if (!rl.allowed) {
      return res.status(rl.status).json({ error: rl.message, reason: rl.reason });
    }

    const apiKey = process.env.KAKAO_REST_KEY;
    if (!apiKey) throw new Error("Kakao API Key 미설정");
    const params = new URLSearchParams({ query: query.trim(), x, y, radius, sort });
    const kakaoRes = await fetch(
      `https://dapi.kakao.com/v2/local/search/keyword.json?${params}`,
      {
        headers: { Authorization: `KakaoAK ${apiKey}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!kakaoRes.ok) throw new Error(`카카오 검색 실패 (HTTP ${kakaoRes.status})`);
    const { documents } = await kakaoRes.json();
    if (!Array.isArray(documents) || !documents.length) throw new Error("검색 결과 없음");
    return res.status(200).json({ documents });
  } catch (err) {
    console.error("[kakaoSearch] 실패:", logMessage(err));
    await rl?.refund();
    return res.status(502).json({ error: "근처 맛집을 찾지 못했어.", reason: "upstream" });
  }
}
