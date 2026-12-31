import { test } from "node:test";
import assert from "node:assert/strict";
import { isMenuDone, menus, pickMenu } from "../src/lib/utils/menus.js";
import { newestFirst } from "../src/lib/utils/today.js";
import { splitTmiCards } from "../src/lib/utils/tmiCards.js";

const day = "2026-12-30";
const tomorrow = "2026-12-31";
const readFrom = values => key => values[key] ?? null;

test("일곱 메뉴의 오늘 기록만 완료로 센다", () => {
  const read = readFrom({
    dilemma_history: JSON.stringify([{ date: day, options: { a: "왼쪽", b: "오른쪽" }, choice: "a", votes: { a: 1, b: 0 } }]),
    ["fortune_result_" + day]: "운세 글",
    today_meal_history: JSON.stringify(Array(3).fill({ timestamp: day + "T12:00:00+09:00" })),
    ["todayTmi_" + day]: "기록",
    ["lotto_" + day]: '{"sets":[{}]}',
    ["pension_" + day]: '{"sets":[{}]}',
    ["todaySong_" + day]: '{"title":"노래"}',
  });
  for (const { name } of menus) {
    assert.equal(isMenuDone(name, day, read), true, name);
    assert.equal(isMenuDone(name, tomorrow, read), false, name);
  }
});

test("뭐먹지는 오늘 세 번 받았거나 이 기기의 한도를 다 써야 완료다", () => {
  for (const count of [0, 1, 2, 3]) {
    const read = readFrom({ today_meal_history: JSON.stringify(Array(count).fill({ timestamp: day + "T00:00:00+09:00" })) });
    assert.equal(isMenuDone("meal", day, read), count === 3);
  }
  const limited = readFrom({ "today-meal-limited": day });
  assert.deepEqual([isMenuDone("meal", day, limited), isMenuDone("meal", tomorrow, limited)], [true, false]);
});

test("예전 버전이 결과 없이 남긴 잠금은 완료로 세지 않는다", () => {
  const locked = '{"sets":[],"locked":true,"lockMessage":"오늘 사용 횟수를 다 썼어."}';
  const read = readFrom({
    "fortune:last_date": day, "today-meal-date": day, "today-meal-count": "3",
    todayTmi_locked: day, todaySong_locked: day, ["lotto_" + day]: locked, ["pension_" + day]: locked,
  });
  assert.deepEqual(menus.filter(({ name }) => isMenuDone(name, day, read)), []);
});

test("통계 캐시와 히스토리는 오늘의 결과가 아니다", () => {
  const read = readFrom({
    lotto_stats_cache: "{}", pension_stats_cache: "{}",
    todayTmi_history: "[]", todaySong_history: "[]", today_meal_history: "[]",
    ["fortune_name_" + day]: "이름",
  });
  assert.equal(menus.some(item => isMenuDone(item.name, day, read)), false);
});

test("브라우저가 저장소 접근을 차단해도 홈을 열 수 있다", () => {
  const blocked = () => { throw new Error("저장소 차단"); };
  for (const item of menus) assert.equal(isMenuDone(item.name, day, blocked), false);
});

test("미완료 메뉴가 여럿이면 직전 선택을 건너뛴다", () => {
  const [a, b] = menus;
  assert.equal(pickMenu([a, b], a), b);
  assert.equal(pickMenu([a, b], b), a);
  assert.ok([a, b].includes(pickMenu([a, b])));
});

test("한 메뉴만 남으면 다시 고를 수 있고 모두 완료하면 추천이 없다", () => {
  const [a] = menus;
  assert.equal(pickMenu([a], a), a);
  assert.equal(pickMenu([], a), null);
});

test("TMI 번호로 카드를 구분하고 이어지는 줄과 소수는 본문에 남긴다", () => {
  assert.deepEqual(splitTmiCards("1. 첫 줄\n이어지는 설명\n3.14는 원주율의 근삿값\n  2) 다음 카드\n10. 끝"), [
    { number: "1", text: "첫 줄\n이어지는 설명\n3.14는 원주율의 근삿값" },
    { number: "2", text: "다음 카드" },
    { number: "10", text: "끝" },
  ]);
});

test("TMI 번호가 없으면 줄바꿈을 유지해서 전체를 한 장으로 보여준다", () => {
  const text = "첫 문장.\n\n다음 문장에 있는 2. 숫자도 본문";
  assert.deepEqual(splitTmiCards(text), [{ number: "", text }]);
});

test("TMI 도입부는 첫 카드에 포함하고 윈도우 줄바꿈도 처리한다", () => {
  assert.deepEqual(splitTmiCards("오늘의 이야기\r\n1. 첫째\r\n2. 둘째"), [
    { number: "1", text: "오늘의 이야기\r\n첫째" },
    { number: "2", text: "둘째" },
  ]);
});

test("늦게 저장된 어제 기록도 날짜순으로 놓고 같은 날짜는 순서를 지킨다", () => {
  const list = [{ date: day, id: 1 }, { date: tomorrow, id: 2 }, { date: day, id: 3 }];
  assert.deepEqual(list.sort(newestFirst).map((item) => item.id), [2, 1, 3]);
});
