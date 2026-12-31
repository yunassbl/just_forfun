// 화면을 다시 열어도 같은 메뉴·날짜의 요청이 진행 중이면 그 결과를 기다린다.
const pending = new Map();

export function dailyRequest(key, run, input) {
    if (!pending.has(key)) {
        const promise = run().finally(() => pending.delete(key));
        pending.set(key, { promise, input });
    }
    return pending.get(key).promise;
}

// 요청 중에 나갔다 온 화면이 이어받을 요청과 그때 고른 값
export function pendingRequest(key) {
    return pending.get(key);
}
