/// 운세 백엔드 api 
/// 

import { logMessage } from "./_lib/errorLog.js";
import dotenv from 'dotenv';
import { checkRateLimit } from './_lib/rateLimit.js';
import { readJsonBody } from './_lib/readJsonBody.js';
import { plainText, requestCompletion } from "./_lib/openai.js";

dotenv.config();

const CARDS = {
    summary: '오늘을 한 줄로. 25자 이내',
    fortune: '오늘의 운세. 두 문단, 모두 합쳐 3~5문장. 문단은 줄바꿈으로 나누기',
    tip: '오늘 해보면 좋은 일 하나. 30자 이내',
    caution: '오늘 조심할 일 하나. 30자 이내',
};

// GPT에게 맡기면 사람마다 비슷하게 나와서 행운의 아이템과 글의 소재는 여기서 뽑는다.
const ITEMS = [
    '줄무늬 양말', '귤 두 개', '노란 포스트잇', '따뜻한 캔커피', '500원짜리 동전', '초록색 볼펜', '체크무늬 셔츠', '딸기우유',
    '새 칫솔', '접이식 우산', '오래된 영수증', '파란 머그컵', '민트 사탕', '손난로', '영화표', '은색 열쇠고리', '삼각김밥',
    '빨간 목도리', '책갈피', '핸드크림', '구운 계란', '하얀 운동화', '이어폰', '나무젓가락', '보라색 머리끈', '바나나',
    '손거울', '교통카드', '호두과자', '동그란 안경', '냉장고 자석', '고무줄', '초코 과자', '분홍색 지우개', '카드 지갑',
    '종이컵', '모자', '작은 화분', '물티슈', '스티커 한 장',
];
const TOPICS = ['연락', '산책', '정리', '먹는 것', '돈', '약속', '휴식', '음악', '옷차림', '새로운 길', '사진', '칭찬', '잠', '선물', '말투'];

function pickTwo(list) {
    const first = Math.floor(Math.random() * list.length);
    const second = (first + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    return [list[first], list[second]];
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    let rl;
    try {
        const { name, vibe } = await readJsonBody(req);
        if (typeof name !== 'string' || !/^[가-힣a-zA-Z]{2,10}$/.test(name) ||
            !['최고', '좋음', '보통', '나쁨', '최악'].includes(vibe)) {
            return res.status(400).json({ error: '이름은 한글이나 영어로 2~10자까지 쓰고 기분을 골라줘.' });
        }
        rl = await checkRateLimit(req, { route: 'fortune', dailyLimit: 1, usesGpt: true, keepAnswer: true });
        if (rl.answer) return res.status(200).json(rl.answer);
        if (!rl.allowed) {
            return res.status(rl.status).json({ error: rl.message, reason: rl.reason });
        }

        // 점수는 여기서 뽑고 GPT가 글을 점수에 맞춘다.
        const score = 60 + Math.floor(Math.random() * 41);
        const luck = score >= 90 ? '아주 좋은 날이야. 마음껏 기대하게 해줘.'
            : score >= 75 ? '꽤 괜찮은 날이야. 좋은 일을 위주로 말해줘.'
            : '조금 아쉬운 날이야. 조심할 것을 솔직하게 알려주고 응원으로 끝내줘.';
        const [item] = pickTwo(ITEMS);
        const [good, careful] = pickTwo(TOPICS);
        const prompt = `
        너는 친구처럼 편한 점술가야. 오늘의 운세를 재미있고 신비롭게 풀어줘.

        이름: ${name}
        지금 기분: ${vibe}
        오늘의 행운 점수: 100점 만점에 ${score}점. ${luck}
        해보면 좋은 일의 소재: ${good}
        조심할 일의 소재: ${careful}

        조건:
        - 친한 친구한테 하는 반말로 써줘.
        - 글 분위기를 점수에 맞춰줘. 점수는 화면에 따로 나오니까 숫자로 쓰지 마.
        - 두 소재는 운세 글에도 자연스럽게 녹여줘. "미뤄둔 일"이나 "작은 행운" 같은 흔한 말은 피해줘.
        - 기분이 나쁘다고 하면 먼저 알아주고 위로해줘.
        - 위로나 칭찬, 응원의 말을 넣어줘.`;

        const message = await requestCompletion({
            messages: [{ role: "user", content: prompt }],
            maxTokens: 900,
            tools: [{
                type: "function",
                function: {
                    name: "return_fortune",
                    description: "오늘의 운세를 칸에 나눠서 반환",
                    parameters: {
                        type: "object",
                        properties: Object.fromEntries(
                            Object.entries(CARDS).map(([key, description]) => [key, { type: "string", description }])
                        ),
                        required: Object.keys(CARDS),
                    },
                },
            }],
            tool_choice: { type: "function", function: { name: "return_fortune" } },
        });
        const written = JSON.parse(message.tool_calls?.[0]?.function?.arguments);
        const cards = Object.fromEntries(Object.keys(CARDS).map((key) => [key, plainText(written[key])]));
        if (Object.values(cards).some((text) => !text)) throw new Error('빈 운세');
        return res.status(200).json(await rl.keep({ name, vibe, score, ...cards, item }));
    } catch (err) {
        console.error("[fortune] 실패:", logMessage(err));
        await rl?.refund();
        return res.status(502).json({ error: '운세를 불러오지 못했어.', reason: 'upstream' });
    }
}
