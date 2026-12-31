// Vercel의 파싱된 body와 Node 요청 스트림을 모두 지원한다.
export async function readJsonBody(req) {
    try {
        let body = req.body;
        if (body === undefined && req[Symbol.asyncIterator]) {
            const chunks = [];
            for await (const chunk of req) chunks.push(Buffer.from(chunk));
            body = Buffer.concat(chunks);
        }
        if (typeof body === "string" || Buffer.isBuffer(body)) {
            body = JSON.parse(body.toString());
        }
        return body && typeof body === "object" && !Array.isArray(body) ? body : {};
    } catch {
        // 필수 필드 검증에서 400으로 처리한다.
        return {};
    }
}
