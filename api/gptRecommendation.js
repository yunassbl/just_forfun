// /// 백엔드 프록시
// ///

import { logMessage } from "./_lib/errorLog.js";
import dotenv from "dotenv";
import { checkRateLimit } from "./_lib/rateLimit.js";
import { readJsonBody } from "./_lib/readJsonBody.js";
import { MODEL, plainText, requestCompletion } from "./_lib/openai.js";

dotenv.config();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  let rl;
  try {
    const { places, meal } = await readJsonBody(req);
    const normalizedPlaces = normalizePlaces(places);
    if (!normalizedPlaces.length) {
      return res.status(400).json({ error: "추천할 음식점 정보가 부족해." });
    }

    rl = await checkRateLimit(req, { route: "meal", dailyLimit: 3, usesGpt: true });
    if (!rl.allowed) {
      return res.status(rl.status).json({ error: rl.message, reason: rl.reason });
    }

    const message = await requestCompletion({
      messages: [
        {
          role: "system",
          content:
            "너는 사용자의 기분과 위치에 맞춰 맛집을 추천해주는 밝은 친구야. 응답은 반드시 JSON 형식의 도구 호출로 반환해.",
        },
        {
          role: "user",
          content: buildPlacesPrompt(normalizedPlaces, ["아침", "점심", "저녁", "야식"].includes(meal) ? meal : ""),
        },
      ],
      maxTokens: 800,
      tools: [
        {
          type: "function",
          function: {
            name: "return_recommendations",
            description: "사용자에게 추천할 맛집 리스트",
            parameters: {
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      no: {
                        type: "integer",
                        description: "음식점 리스트에 적힌 번호",
                      },
                      reason: {
                        type: "string",
                        description: "친구를 꼬시는 한 문장",
                      },
                    },
                    required: ["no", "reason"],
                  },
                },
                encouragement: {
                  type: "string",
                  description: "마지막 응원의 한마디",
                },
              },
              required: ["items"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "return_recommendations" } },
    });
    const parsed = JSON.parse(message.tool_calls?.[0]?.function?.arguments);
    const items = pickPlaces(parsed?.items, normalizedPlaces);
    if (!items.length) throw new Error("빈 맛집 추천");
    if (typeof parsed.encouragement === "string" && parsed.encouragement.trim()) {
      items.push({ name: "응원 한 마디", reason: plainText(parsed.encouragement) });
    }

    return res.status(200).json({
      success: true,
      items,
      model: MODEL,
      timestamp: new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }),
    });
  } catch (err) {
    console.error("[gptRecommendation] 실패:", logMessage(err));
    await rl?.refund();
    return res.status(502).json({ error: "맛집을 추천하지 못했어.", reason: "upstream" });
  }
}

function normalizePlaces(places) {
  if (!Array.isArray(places)) return [];
  const clean = (value) => typeof value === "string" ? value.trim().slice(0, 80) : "";
  return places.slice(0, 20).map((place) => {
    const id = clean(place?.place_url).match(/^https?:\/\/place\.map\.kakao\.com\/(\d+)$/)?.[1];
    return {
      name: clean(place?.place_name),
      category: clean(place?.category_name).split(">").at(-1).trim(), // "음식점 > 한식 > 국밥"
      distance: Number.parseInt(place?.distance, 10) || 0,
      url: id ? `https://place.map.kakao.com/${id}` : "",
    };
  }).filter((place) => place.name);
}

// 이름, 거리, 지도 주소는 GPT가 쓴 값 대신 검색 결과에서 가져와 없는 가게가 나오지 않게 한다.
function pickPlaces(items, places) {
  if (!Array.isArray(items)) return [];
  const picked = new Map();
  for (const item of items) {
    const place = places[item?.no - 1];
    if (!place || picked.has(place)) continue;
    picked.set(place, { ...place, reason: typeof item.reason === "string" ? plainText(item.reason) : "" });
  }
  return [...picked.values()].slice(0, 5).sort((a, b) => a.distance - b.distance);
}

function buildPlacesPrompt(places, meal) {
  const today = new Intl.DateTimeFormat("ko-KR", {
    month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul",
  }).format(new Date());
  const placeList = places
    .map(({ name, category, distance }, index) =>
      `${index + 1}. ${name} (${[category, distance && `${distance}m`].filter(Boolean).join(", ") || "정보 없음"})`)
    .join("\n");

  return `
    오늘은 ${today}이고, ${meal || "식사"} 먹을 곳을 찾고 있어.
    아래는 내 위치에서 1km 안에 있는 음식점이야. 5곳을 골라 리스트에 적힌 번호로 알려줘.

    - 시간대와 계절에 어울리는 곳을 먼저 고르고, 서로 다른 종류를 섞어줘.
    - 고른 이유는 곳마다 친구한테 카톡으로 "여기 가자"고 꼬시는 것처럼 반말로 한 문장, 40자 이내로 써줘.
    - 어떤 음식인지, 가까운지, 시간대, 계절만 가지고 꼬셔. 맛, 가격, 분위기, 인기, 영업시간은 모르는 정보니까 아는 척하지 마.
    - 가게 이름과 거리 숫자는 화면에 나오니까 다시 쓰지 마. "업종", "종류", "선택", "후보" 같은 설명하는 말도 쓰지 마.
    - 다섯 문장은 시작하는 말과 끝나는 말이 전부 달라야 해. "~하기 좋아"는 쓰지 마.
    - 절대로 임의로 음식점을 만들면 안돼.

    음식점 리스트:
    ${placeList}
    `;
}
