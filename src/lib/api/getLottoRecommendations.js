import { requestJson } from "./request.js";

// 번호는 받자마자 저장하고, 화면에는 눈동자가 한 바퀴 돈 다음에 보여준다.
export async function afterRoll(request) {
  const [sets] = await Promise.all([request, new Promise((resolve) => setTimeout(resolve, 800))]);
  return sets;
}

export async function getLottoRecommendations(candidates, options = {}) {
  const body = options.game === "pension"
    ? { game: "pension", groupCandidates: options.groupCandidates, digitCandidates: options.digitCandidates }
    : { candidates };

  return requestJson("/api/lottoRecommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
