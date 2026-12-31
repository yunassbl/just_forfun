import { findDilemma } from "./dilemmaHistory.js";
import { countMeals, DAILY_LIMIT } from "./mealHistory.js";
import { getKstDate } from "./today.js";

export const menus = [
  { name: "dilemma", route: "/dilemma", title: "오늘의 딜레마?", short: "딜레마", description: "하나만 골라야 한다면?" },
  { name: "fortune", route: "/fortune", title: "오늘의 운세?", short: "운세", description: "이름과 기분으로 오늘 운세 한 방에!" },
  { name: "meal", route: "/meal", title: "오늘 뭐먹지?", short: "맛집 추천", description: "위치 기반으로 맛집 추천 받아보기" },
  { name: "tmi", route: "/tmi", title: "오늘의 TMI?", short: "TMI", description: "가벼운 지식으로 웃음 한 스푼" },
  { name: "lotto", route: "/lotto", title: "오늘의 로또?", short: "로또", description: "통계 기반 후보에서 번호 조합!" },
  { name: "pension", route: "/pension", title: "오늘의 연금?", short: "연금복권", description: "연금복권 최신번호와 빈도 기반 조합!" },
  { name: "song", route: "/music", title: "오늘의 노래?", short: "노래", description: "기분에 맞는 노래 한 곡 추천" },
];

export function isMenuDone(name, today = getKstDate(), read = key => localStorage.getItem(key)) {
  try {
    switch (name) {
      case "fortune": return Boolean(read(`fortune_result_${today}`));
      case "dilemma": return Boolean(findDilemma(today, read));
      case "meal": return countMeals(today, read) >= DAILY_LIMIT;
      case "tmi": return read(`todayTmi_${today}`) !== null;
      case "lotto": return JSON.parse(read(`lotto_${today}`))?.sets?.length > 0;
      case "pension": return JSON.parse(read(`pension_${today}`))?.sets?.length > 0;
      case "song": return read(`todaySong_${today}`) !== null;
      default: return false;
    }
  } catch {
    return false;
  }
}

export function pickMenu(remaining, previous) {
  if (remaining.length < 2) return remaining[0] ?? null;
  const choices = remaining.filter(item => item.name !== previous?.name);
  return choices[Math.floor(Math.random() * choices.length)];
}

// 같은 탭에서 늦게 끝난 작업은 storage 이벤트가 없어서 홈에 직접 알린다.
export async function runMenuAction(action) {
  try {
    await action();
  } finally {
    window.dispatchEvent(new Event("menufinished"));
  }
}
