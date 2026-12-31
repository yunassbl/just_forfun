import { requestJson } from "./request.js";

export async function getFortune({ name, vibe }, { signal = undefined } = {}) {
    const data = await requestJson("/api/fortune", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, vibe }),
        signal,
    });
    if (!data.fortune?.trim()) throw new Error("운세를 불러오지 못했어. 다시 해줘.");
    return data;
}
