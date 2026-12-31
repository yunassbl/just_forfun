const KEY = "jf_device_id";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getDeviceId() {
    try {
        const saved = localStorage.getItem(KEY);
        if (UUID_RE.test(saved)) return saved;
        const id = crypto.randomUUID();
        localStorage.setItem(KEY, id);
        return id;
    } catch {
        // 저장이 제한된 브라우저에서는 서버의 IP 기준을 사용한다.
        return null;
    }
}
