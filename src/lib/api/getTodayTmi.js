import { requestJson } from "./request.js";

export async function getTodayTmi(category = "") {
    const search = category ? `?category=${encodeURIComponent(category)}` : "";
    const data = await requestJson(`/api/todayTmi${search}`);
    if (!data.tmi?.trim()) throw new Error("TMI를 불러오지 못했어. 다시 해줘.");
    return data;
}
