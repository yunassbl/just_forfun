import { requestJson } from "../api/request.js";

export async function searchKakaoPlaces(query, x, y, radius = 1000, sort = "accuracy") {
    const data = await requestJson("/api/kakaoSearch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, x: Number(x), y: Number(y), radius, sort }),
    });
    return data.documents || [];
}
