// 오늘의 tmi 백엔드 api

import { logMessage } from "./_lib/errorLog.js";
import dotenv from 'dotenv';
import { checkRateLimit, getDeviceId, getKstDate } from './_lib/rateLimit.js';
import { plainText, requestCompletion } from "./_lib/openai.js";
import { TMI_FACTS, pickFacts } from "./_lib/tmiFacts.js";

dotenv.config();

export async function GET(req) {
    if (req.method !== "GET") return Response.json({ error: "Method Not Allowed" }, { status: 405 });

    let rl;
    try {
        const category = (new URL(req.url).searchParams.get("category") || "").trim();
        if (category && !Object.hasOwn(TMI_FACTS, category)) {
            return Response.json({ error: "카테고리를 다시 골라줘." }, { status: 400 });
        }
        rl = await checkRateLimit(req, {
            route: "tmi", dailyLimit: 1, usesGpt: true, gptOptional: true, keepAnswer: true,
        });
        if (rl.answer) return Response.json(rl.answer);
        if (!rl.allowed) {
            return Response.json({ error: rl.message, reason: rl.reason }, { status: rl.status });
        }

        const facts = pickFacts(category, getDeviceId(req), getKstDate());
        const comments = rl.gpt ? await getComments(facts) : [];
        const tmi = facts.map((fact, i) => `${i + 1}. ${fact}${comments[i] ? `\n${comments[i]}` : ""}`).join("\n");
        return Response.json(await rl.keep({ tmi, category }));
    } catch (err) {
        console.error("[todayTmi] 실패:", logMessage(err));
        await rl?.refund();
        return Response.json({ error: "TMI를 불러오지 못했어.", reason: "upstream" }, { status: 502 });
    }
}

// 사실은 확인해 둔 문장을 그대로 보여주고 GPT는 한마디만 붙인다. 실패하면 한마디 없이 보여준다.
async function getComments(facts) {
    try {
        const message = await requestCompletion({
            messages: [
                {
                    role: "system",
                    content: `너는 쓸모없는 잡지식을 좋아하는 한국인 친구야. 단톡방에 사실 세 개가 올라왔어. 하나마다 카톡 답장처럼 짧은 한마디를 반말로 써줘.

- 사실은 화면에 그대로 나와. 다시 설명하거나 요약하지 마.
- 새로운 정보, 숫자, 이름, 이유는 넣지 마. 놀람, 가벼운 농담, 되묻는 말만 써.
- 한마디는 한 문장, 25자 이내로 써.
- 세 개의 말투와 끝맺는 말이 서로 달라야 해.
- "~구나", "~네요", "~다더라", "~처럼 보여" 같은 책 말투나 전해 듣는 말투는 쓰지 마.
- 번호, 이모지, 따옴표, 별표는 쓰지 마.

예를 들어 "해마는 수컷이 새끼를 낳아."라면
좋은 답: 와 아빠 진짜 고생하네 / 잠깐, 그럼 엄마는 뭐 해?
나쁜 답: 해마는 참 독특한 동물이구나 / 수컷이 새끼를 낳는다니 신기하네요`,
                },
                { role: "user", content: facts.map((fact, i) => `사실 ${i + 1}: ${fact}`).join("\n") },
            ],
            maxTokens: 300,
            timeoutMs: 12000,
            tools: [{
                type: "function",
                function: {
                    name: "return_comments",
                    description: "사실마다 붙일 한마디를 받은 순서대로 반환",
                    parameters: {
                        type: "object",
                        properties: { comments: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 } },
                        required: ["comments"],
                    },
                },
            }],
            tool_choice: { type: "function", function: { name: "return_comments" } },
        });
        const { comments } = JSON.parse(message.tool_calls?.[0]?.function?.arguments ?? "{}");
        if (!Array.isArray(comments) || comments.length !== facts.length) throw new Error("한마디 수가 다름");
        return comments.map(cleanComment);
    } catch (err) {
        console.warn("[todayTmi] 한마디 없이 보여줌:", logMessage(err));
        return [];
    }
}

// 숫자가 있으면 새 정보를 지어냈을 수 있어 쓰지 않는다. 카드를 나누는 번호와 헷갈리는 것도 막는다.
function cleanComment(comment) {
    const text = plainText(typeof comment === "string" ? comment : "").replace(/\s+/g, " ");
    return text.length <= 80 && !/\d/.test(text) ? text : "";
}
