import { countVotes, findDilemma, votePercent } from "./dilemmaHistory.js";
import { countReceivedMeals, getMealHistory } from "./mealHistory.js";
import { getKstDate } from "./today.js";
import { splitComment, splitTmiCards } from "./tmiCards.js";

const readStorage = (key) => localStorage.getItem(key);
const parse = (raw) => JSON.parse(raw) ?? {};

// GPT가 쓴 운세에는 "길동아"처럼 이름을 부르는 말이 섞일 수 있다. 기록은 남에게 공유하므로 점수마다 정해둔 말만 쓴다.
/** @type {[number, string][]} */
const LUCK = [
  [100, "만점! 오늘 하루는 통째로 네 거야"],
  [95, "뭘 해도 잘 풀리는 날이야"],
  [90, "괜히 어깨가 으쓱한 날이야"],
  [85, "발걸음이 가벼운 날이야"],
  [80, "은근히 잘 풀리는 날이야"],
  [75, "이만하면 꽤 괜찮은 날이야"],
  [70, "천천히 가면 더 좋은 날이야"],
  [65, "한 번 더 확인하면 좋은 날이야"],
  [0, "맛있는 거 먹고 푹 쉬는 날이야"],
];

// 메뉴마다 오늘 저장한 결과를 title(큰 글씨)과 detail(작은 글씨)로 줄인다. 결과가 없으면 아무것도 돌려주지 않는다.
// 공유 이미지에도 쓰므로 이름, 위치, 가게 이름은 넣지 않는다.
const summaries = {
  fortune(today, read) {
    if (!read(`fortune_result_${today}`)) return;
    const score = Number(read(`fortune_score_${today}`));
    if (!score) return { title: "운세 봤어" }; // 예전 기록에는 점수가 없을 수 있다.
    return { score, title: "운세 봤어", detail: LUCK.find(([min]) => score >= min)[1] };
  },
  dilemma(today, read) {
    const entry = findDilemma(today, read);
    if (!entry) return;
    const alone = countVotes(entry.votes) < 2;
    return {
      title: entry.options[entry.choice],
      detail: alone ? "첫 번째로 골랐어" : `${votePercent(entry.votes, entry.choice)}%가 같은 거 골랐어`,
    };
  },
  meal(today, read) {
    // 서버가 한도를 다 썼다고 알려준 날에는 받은 기록이 없을 수 있다.
    const [latest] = getMealHistory(read);
    if (getKstDate(new Date(latest?.timestamp ?? 0)) !== today) return;
    return { title: latest.meal && latest.type ? `${latest.meal}은 ${latest.type}` : "맛집 찾아봤어", detail: `맛집 추천 ${countReceivedMeals(today, read)}번 받았어` };
  },
  tmi(today, read) {
    const text = read(`todayTmi_${today}`)?.trim();
    if (!text) return;
    const cards = splitTmiCards(text);
    const saved = parse(read("todayTmi_history") || "[]").find((entry) => entry.date === today);
    const { fact } = splitComment(cards[0].text);
    return { title: `${saved?.category ?? "랜덤"} TMI ${cards.length}개`, detail: fact.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? fact };
  },
  song(today, read) {
    const { title, artist } = parse(read(`todaySong_${today}`));
    return title && { title, detail: artist };
  },
  lotto(today, read) {
    const numbers = parse(read(`lotto_${today}`)).sets?.[0]?.numbers;
    return numbers?.length && { numbers, title: numbers.join(" "), detail: "오늘의 첫 번째 세트" };
  },
  pension(today, read) {
    const set = parse(read(`pension_${today}`)).sets?.[0];
    return set?.number && { title: `${set.group}조 ${set.number}`, detail: "오늘의 첫 번째 세트" };
  },
};

const LABELS = { fortune: "운세", dilemma: "딜레마", meal: "뭐먹지", tmi: "TMI", song: "노래", lotto: "로또", pension: "연금" };

export function getTodayRecord(today = getKstDate(), read = readStorage) {
  return Object.entries(LABELS).map(([name, label]) => {
    let summary;
    try {
      summary = summaries[name](today, read);
    } catch {
      // 저장소가 막혔거나 기록이 깨졌으면 아직 안 한 메뉴로 본다.
    }
    return { name, label, done: Boolean(summary), ...summary };
  });
}
