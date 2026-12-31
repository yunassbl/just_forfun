import { getDeviceId } from "../utils/deviceId.js";

export async function requestJson(url, options = {}) {
    const headers = new Headers(options.headers);
    const id = getDeviceId();
    if (id) headers.set("X-Device-Id", id);

    let response;
    try {
        response = await fetch(url, { ...options, headers });
    } catch {
        throw new Error(options.signal?.aborted
            ? "응답이 늦어지고 있어. 잠시 후 다시 해줘."
            : "연결을 확인하고 다시 시도해줘.");
    }

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        throw Object.assign(new Error(data?.error || "응답을 받지 못했어. 잠시 후 다시 해줘."), {
            status: response.status,
            reason: data?.reason,
        });
    }
    return data;
}
