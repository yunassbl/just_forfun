import { requestJson } from "./request.js";

export async function callGptWithPlaces(places, meal) {
    const { items } = await requestJson("/api/gptRecommendation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ places, meal }),
    });
    if (!items?.length) throw new Error("맛집을 추천하지 못했어. 다시 해줘.");
    return items;
}
