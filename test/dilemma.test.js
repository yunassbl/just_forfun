import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { DILEMMAS, getDilemma } from "../src/lib/utils/dilemmas.js";
import { findDilemma, getDilemmaHistory, saveDilemma, votePercent } from "../src/lib/utils/dilemmaHistory.js";
import { countMeals } from "../src/lib/utils/mealHistory.js";
import { getTodayRecord } from "../src/lib/utils/todayRecord.js";

const day = "2026-12-30";
const entry = (date, choice = "a", votes = { a: 2, b: 1 }) => ({ date, id: 0, options: { a: "왼쪽", b: "오른쪽" }, comments: { a: "가", b: "나" }, choice, votes });
let storage;

beforeEach(() => {
  storage = {};
  globalThis.localStorage = { getItem: (key) => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); } };
});

test("딜레마 질문 100개는 서로 다르고 칸에 들어가는 길이다", () => {
  assert.equal(DILEMMAS.length, 100);
  assert.equal(new Set(DILEMMAS.flat()).size, 400);
  for (const [a, b, forA, forB] of DILEMMAS) {
    assert.ok([a, b].every((text) => text.length <= 15) && [forA, forB].every((text) => text.length <= 30), a);
  }
});

test("딜레마는 날마다 하나씩 바뀌고 100일 동안 겹치지 않는다", () => {
  const start = Date.parse("2027-01-01");
  const ids = Array.from({ length: 101 }, (_, i) => getDilemma(new Date(start + i * 86400000).toISOString().slice(0, 10)).id);
  assert.equal(new Set(ids).size, 100);
  assert.equal(ids[0], ids[100]);
});

test("고른 답은 최신 날짜부터 10개만 저장하고 같은 날은 새 표로 바꾼다", () => {
  for (let i = 1; i <= 12; i++) saveDilemma(entry(`2026-12-${String(i).padStart(2, "0")}`));
  saveDilemma(entry("2026-12-05", "a", { a: 9, b: 1 }));
  const dates = getDilemmaHistory().map(({ date }) => date);
  assert.deepEqual([dates.length, dates[0], dates.at(-1)], [10, "2026-12-12", "2026-12-03"]);
  assert.equal(findDilemma("2026-12-05").votes.a, 9);
  saveDilemma(entry("2026-12-05", "a", { a: 1, b: 0 })); // 다른 탭의 옛 응답이 늦게 왔다.
  assert.equal(findDilemma("2026-12-05").votes.a, 9);
  assert.equal(findDilemma(day), undefined);
  for (const broken of ["{", "{}", "null", '[null,{"date":"2026-12-30"}]']) assert.deepEqual(getDilemmaHistory(() => broken), []);
});

test("두 비율의 합은 늘 100이다", () => {
  for (const votes of [{ a: 1, b: 0 }, { a: 0, b: 1 }, { a: 1, b: 2 }, { a: 1, b: 1 }, { a: 199, b: 1 }, { a: 5, b: 3 }]) {
    assert.equal(votePercent(votes, "a") + votePercent(votes, "b"), 100);
  }
  assert.deepEqual([votePercent({ a: 1, b: 2 }, "a"), votePercent({ a: 0, b: 1 }, "a")], [33, 0]);
});

const full = {
  ["fortune_result_" + day]: "운세 글", ["fortune_score_" + day]: "87", ["fortune_name_" + day]: "홍길동",
  ["fortune_cards_" + day]: '{"summary":"커피가 풀리는 날"}',
  dilemma_history: JSON.stringify([entry(day)]),
  today_meal_history: JSON.stringify([
    { timestamp: day + "T12:00:00+09:00", meal: "저녁", type: "한식", address: "서울시 비밀동", method: "김밥집 추천" },
    { timestamp: day + "T11:00:00+09:00", meal: "점심", type: "중식" },
  ]),
  ["todayTmi_" + day]: "1. 문어는 심장이 3.5개가 아니라 세 개야. 헤엄칠 땐 하나가 쉬어.\n웃기지\n2. 둘\n3. 셋",
  todayTmi_history: JSON.stringify([{ date: day, category: "동물" }]),
  ["todaySong_" + day]: '{"title":"밤편지","artist":"아이유"}',
  ["lotto_" + day]: '{"sets":[{"numbers":[1,2,3,4,5,45]},{"numbers":[9]}]}',
  ["pension_" + day]: '{"sets":[{"group":"3","number":"482915"}]}',
};
const recordOf = (values, date = day) => getTodayRecord(date, (key) => values[key] ?? null);

test("오늘의 기록은 일곱 메뉴를 한 줄씩 줄이고 다른 날 기록은 넣지 않는다", () => {
  assert.deepEqual(recordOf(full).map(({ name, done, title, detail }) => [name, done, title, detail]), [
    ["fortune", true, "운세 봤어", "발걸음이 가벼운 날이야"],
    ["dilemma", true, "왼쪽", "67%가 같은 거 골랐어"],
    ["meal", true, "저녁은 한식", "맛집 추천 2번 받았어"],
    ["tmi", true, "동물 TMI 3개", "문어는 심장이 3.5개가 아니라 세 개야."],
    ["song", true, "밤편지", "아이유"],
    ["lotto", true, "1 2 3 4 5 45", "오늘의 첫 번째 세트"],
    ["pension", true, "3조 482915", "오늘의 첫 번째 세트"],
  ]);
  assert.equal(recordOf(full)[0].score, 87);
  assert.ok(recordOf(full, "2026-12-31").every(({ done }) => !done));
});

test("오늘의 기록에는 이름, 위치, 가게 이름이 들어가지 않는다", () => {
  assert.doesNotMatch(JSON.stringify(recordOf(full)), /홍길동|비밀동|김밥집/);
  // 이름을 바꾸거나 애칭으로 불러도 새지 않게 GPT가 쓴 글은 아예 쓰지 않는다.
  for (const [name, summary] of [["홍길동", "길동아 좋은 날"], ["별이", "길동아 좋은 날"], ["김솔", "솔아 힘내"], ["Jimin", "지민아 최고"]]) {
    const cards = JSON.stringify({ summary, tip: summary, caution: summary });
    assert.deepEqual(recordOf({ ...full, ["fortune_name_" + day]: name, ["fortune_cards_" + day]: cards, ["fortune_result_" + day]: summary }), recordOf(full));
  }
});

test("운세 점수마다 한 줄이 있고 이미지 한 줄에 들어간다", () => {
  for (let score = 60; score <= 100; score++) {
    const [{ detail }] = recordOf({ ...full, ["fortune_score_" + day]: String(score) });
    assert.ok(detail && detail.length <= 25, `${score}점: ${detail}`);
  }
});

test("응답을 못 받아 한도만 다 쓴 날에는 실제로 받은 맛집 추천만 센다", () => {
  const values = { ...full, "today-meal-limited": day };
  assert.equal(recordOf(values)[2].detail, "맛집 추천 2번 받았어");
  assert.equal(countMeals(day, (key) => values[key] ?? null), 3);
  assert.equal(recordOf({ "today-meal-limited": day })[2].done, false);
});

test("예전 기록이나 깨진 기록이 있어도 오늘의 기록이 열린다", () => {
  const old = recordOf({ ["fortune_result_" + day]: "글", ["todayTmi_" + day]: "줄 하나", dilemma_history: JSON.stringify([entry(day, "b", { a: 0, b: 1 })]),
    today_meal_history: JSON.stringify([{ timestamp: day + "T12:00:00+09:00" }]) });
  assert.deepEqual(old.filter(({ done }) => done).map(({ title, detail }) => [title, detail]), [
    ["운세 봤어", undefined], ["오른쪽", "첫 번째로 골랐어"], ["맛집 찾아봤어", "맛집 추천 1번 받았어"], ["랜덤 TMI 1개", "줄 하나"],
  ]);
  const broken = Object.fromEntries(Object.keys(full).map((key) => [key, "{깨짐"]));
  assert.deepEqual(recordOf(broken).filter(({ done }) => done).map(({ title, detail }) => [title, detail]), [["운세 봤어", undefined]]); // 운세는 글이라 깨질 것이 없다.
  assert.ok(getTodayRecord(day, () => { throw new Error("저장소 차단"); }).every(({ done }) => !done));
});
