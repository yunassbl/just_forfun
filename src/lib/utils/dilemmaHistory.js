import { newestFirst } from "./today.js";

const HISTORY_KEY = "dilemma_history";
const HISTORY_SIZE = 10;

// 오늘 고른 답도 이 목록에 있다. 질문 글까지 저장해서 나중에 질문 목록이 바뀌어도 그대로 보인다.
export function getDilemmaHistory(read = (key) => localStorage.getItem(key)) {
  try {
    const saved = JSON.parse(read(HISTORY_KEY));
    return Array.isArray(saved) ? saved.filter((entry) => entry?.options?.[entry.choice]) : [];
  } catch {
    return [];
  }
}

export function findDilemma(date, read) {
  return getDilemmaHistory(read).find((entry) => entry.date === date);
}

export function countVotes({ a, b }) {
  return a + b;
}

// 하루 동안 표는 늘기만 한다. 탭마다 응답이 뒤바뀌어 도착해도 표가 더 많은 쪽을 남긴다.
export function saveDilemma(entry) {
  const saved = getDilemmaHistory();
  if (saved.some(({ date, id, votes }) => date === entry.date && id === entry.id && countVotes(votes) > countVotes(entry.votes))) return;
  const others = saved.filter(({ date }) => date !== entry.date);
  localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...others].sort(newestFirst).slice(0, HISTORY_SIZE)));
}

// 두 비율의 합은 늘 100이다.
export function votePercent(votes, side) {
  const left = Math.round((votes.a / countVotes(votes)) * 100);
  return side === "a" ? left : 100 - left;
}
