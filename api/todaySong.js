// 오늘의 노래 추천 백엔드 api

import { logMessage } from "./_lib/errorLog.js";
import dotenv from 'dotenv';
import { checkRateLimit } from './_lib/rateLimit.js';
import { plainText, requestCompletion } from "./_lib/openai.js";

dotenv.config();

// 반주나 커버처럼 원곡이 아닌 영상 제목
const NOT_ORIGINAL = /노래방|karaoke|반주|커버|\bcover\b|\binst\b|챌린지|challenge/i;
const VALID_MOODS = ["기분좋은 🌤️", "잔잔한 🌙", "집중하고 싶은 🎧", "우울한 💧", "센치한 🌧", "신나는 🎉"];

export async function POST(req) {
    if (req.method !== "POST") return Response.json({ error: "Method Not Allowed" }, { status: 405 });

    let rl;
    try {
        const body = await req.json().catch(() => null);
        const mood = body?.mood;
        if (!VALID_MOODS.includes(mood)) {
            return Response.json({ error: "기분을 다시 골라줘." }, { status: 400 });
        }

        rl = await checkRateLimit(req, { route: "song", dailyLimit: 1, usesGpt: true, keepAnswer: true });
        if (rl.answer) return Response.json(rl.answer);
        if (!rl.allowed) {
            return Response.json({ error: rl.message, reason: rl.reason }, { status: rl.status });
        }

        // 제목만으로 검색하면 다른 영상이 나올 수 있어 가수도 받는다.
        const prompt = `
    너는 사용자에게 노래를 추천해주는 음악 전문가야.

    사용자의 기분은 "${mood}" 이야.
    이 기분에 어울리는 노래 한 곡을 추천해줘.
    너무 오래된 노래 추천은 피하고, 대중적으로 잘 알려진 곡이면 좋겠어.
    요즘 사람들이 느끼는 힙한 감성도 반영해줘.

    실제로 있는 곡이어야 하고, 제목과 가수를 정확하게 적어줘.
    comment에는 이 노래를 건네면서 친구한테 하는 한마디를 반말로 30자 이내로 써줘.
    발매일, 순위, 가사, 뒷이야기처럼 확인할 수 없는 말은 쓰지 마.
    `;

        const message = await requestCompletion({
            messages: [
                { role: 'system', content: '너는 노래 추천 전문가야. 사용자의 기분에 맞는 노래를 추천해줘.' },
                { role: 'user', content: prompt },
            ],
            maxTokens: 300,
            tools: [
                {
                    type: "function",
                    function: {
                        name: "return_song",
                        description: "추천할 노래를 JSON으로 반환",
                        parameters: {
                            type: "object",
                            properties: {
                                title: {
                                    type: "string",
                                    description: "추천 노래 제목"
                                },
                                artist: {
                                    type: "string",
                                    description: "그 노래를 부른 가수 이름"
                                },
                                comment: {
                                    type: "string",
                                    description: "노래를 건네면서 하는 한마디"
                                }
                            },
                            required: ["title", "artist", "comment"]
                        }
                    }
                }
            ],
            tool_choice: { type: "function", function: { name: "return_song" } }
        });
        const args = message.tool_calls?.[0]?.function?.arguments;
        const content = args || message.content?.replace(/```json|```/g, "");
        const answer = JSON.parse(content);
        const title = answer?.title?.trim();
        const artist = answer?.artist?.trim();
        if (!title || !artist) throw new Error("노래 제목이나 가수 없음");

        const url = await findVideo(`${artist} ${title}`);
        const comment = typeof answer.comment === "string" ? plainText(answer.comment) : "";
        return Response.json(await rl.keep({ title, artist, comment, url, mood }));
    } catch (err) {
        console.error("[todaySong] 실패:", logMessage(err));
        await rl?.refund();
        return Response.json({ error: "노래를 추천하지 못했어.", reason: "upstream" }, { status: 502 });
    }
}

async function findVideo(keyword) {
    const query = encodeURIComponent(keyword);
    const fallback = `https://www.youtube.com/results?search_query=${query}`;
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) return fallback;
    let status;
    try {
        // videoCategoryId=10(음악)으로 좁혀 챌린지나 리뷰 영상이 먼저 나오지 않게 한다.
        const response = await fetch(
            `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${query}&videoEmbeddable=true&videoCategoryId=10&maxResults=5&key=${key}`,
            { signal: AbortSignal.timeout(4000) }
        );
        status = response.status;
        if (!response.ok) {
            console.warn("[todaySong] YouTube 검색 실패:", status);
            return fallback;
        }
        const data = await response.json();
        const items = data.items ?? [];
        const video = items.find((item) => !NOT_ORIGINAL.test(item?.snippet?.title ?? "")) ?? items[0];
        const videoId = video?.id?.videoId;
        return videoId ? `https://www.youtube.com/watch?v=${videoId}` : fallback;
    } catch {
        // 예외 메시지에 API 키가 포함된 요청 URL이 들어갈 수 있다.
        console.warn("[todaySong] YouTube 검색 실패:", status ?? "응답 없음");
        return fallback;
    }
}
