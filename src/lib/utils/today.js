const formatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });

export function getKstDate(now = new Date()) {
    return formatter.format(now);
}

// 자정 전 요청이 늦게 끝나도 기록은 최신 날짜가 위에 오게 한다.
export function newestFirst(a, b) {
    return Number(b.date > a.date) - Number(b.date < a.date);
}

// 열린 화면과 백그라운드에서 돌아온 화면 모두 한국 자정에 맞춘다.
export function watchKstDate(onChange) {
    let timer;
    function refresh() {
        clearTimeout(timer);
        const now = Date.now();
        const today = getKstDate(new Date(now));
        onChange(today);
        const midnight = Date.parse(`${today}T00:00:00+09:00`) + 86400000;
        timer = setTimeout(refresh, midnight - now);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", refresh);
    };
}
