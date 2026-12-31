// 오늘의 딜레마 투표 api

import { getKstDate } from "./_lib/rateLimit.js";
import { castVote } from "./_lib/votes.js";
import { getDilemma } from "../src/lib/utils/dilemmas.js";

export async function POST(req) {
    const { id, choice } = await req.json().catch(() => null) ?? {};
    if (!["a", "b"].includes(choice)) {
        return Response.json({ error: "둘 중 하나를 골라줘." }, { status: 400 });
    }
    const date = getKstDate(); // 처리하는 도중에 자정이 지나도 한 요청은 한 날짜만 쓴다.
    // 자정을 넘겨 도착한 표가 새 질문에 들어가지 않게 한다.
    if (id !== getDilemma(date).id) {
        return Response.json({ error: "그사이 질문이 바뀌었어. 새로고침하고 다시 골라줘." }, { status: 409 });
    }
    const result = await castVote(req, { date, id, choice });
    return result.votes
        ? Response.json(result)
        : Response.json({ error: result.message, reason: result.reason }, { status: result.status });
}
