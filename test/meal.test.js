import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { get } from "svelte/store";
import { fetchRecommendation, loadMealCount, mealCount, mealHistory, progress, recommendation, searchLimitedOn } from "../src/lib/stores/mealStore.js";
import { getKstDate } from "../src/lib/utils/today.js";

const today = getKstDate();
const choice = { meal: "야식", type: "중식" };
const items = [{ name: "김밥집", reason: "맛있어" }];
let saved, answers, calls, sent;

beforeEach((t) => {
  saved = new Map();
  calls = [];
  sent = {};
  answers = { "/api/kakaoSearch": [200, { documents: [{ place_name: "김밥집" }] }], "/api/gptRecommendation": [200, { items }] };
  const mock = (name, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
  };
  mock("localStorage", {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, String(value)),
    removeItem: (key) => saved.delete(key),
  });
  mock("navigator", { geolocation: {
    getCurrentPosition: (success) => success({ coords: { latitude: 37.5, longitude: 127, accuracy: 20 } }),
  } });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    sent[url] = JSON.parse(options.body);
    const [status, body, before] = answers[url];
    before?.();
    return Response.json(body, { status });
  });
  recommendation.set([]);
  loadMealCount();
});

test("추천에 성공하면 결과, 고른 값, 기록, 횟수를 함께 저장한다", async () => {
  await fetchRecommendation(choice);
  assert.deepEqual(JSON.parse(saved.get(`today_meal_result_${today}`)), items);
  assert.deepEqual(get(recommendation), items);
  assert.equal(saved.get(`today_meal_${today}`), "야식");
  assert.equal(saved.get(`today_type_${today}`), "중식");
  assert.equal(get(mealHistory)[0].type, "중식");
  assert.equal(get(mealCount), 1);
  assert.equal(get(progress), "");
});

test("고른 시간대를 보내고, 다시 추천받을 때는 방금 본 곳을 뺀다", async () => {
  const names = ["김밥집", "국밥집", "냉면집", "만둣집", "라면집", "덮밥집"];
  const documents = names.map((place_name) => ({ place_name }));
  answers["/api/kakaoSearch"] = [200, { documents }];
  await fetchRecommendation(choice);
  assert.deepEqual(sent["/api/gptRecommendation"], { places: documents, meal: "야식" });
  await fetchRecommendation(choice); // 방금 김밥집을 봤다.
  assert.deepEqual(sent["/api/gptRecommendation"].places, documents.slice(1));
  answers["/api/kakaoSearch"] = [200, { documents: documents.slice(0, 5) }];
  await fetchRecommendation(choice); // 빼면 다섯 곳이 안 되니 그대로 고른다.
  assert.equal(sent["/api/gptRecommendation"].places.length, 5);
});

test("이름이 같은 다른 가게는 다시 추천받을 때 빼지 않는다", async () => {
  const documents = Array.from({ length: 10 }, (_, i) => ({
    place_name: i === 5 ? "가게0" : `가게${i}`, place_url: `http://place.map.kakao.com/${i}`,
  }));
  answers["/api/kakaoSearch"] = [200, { documents }];
  answers["/api/gptRecommendation"] = [200, { items: documents.slice(0, 5).map(({ place_name }, i) => ({
    name: place_name, url: `https://place.map.kakao.com/${i}`, reason: "",
  })) }];
  await fetchRecommendation(choice);
  await fetchRecommendation(choice);
  assert.deepEqual(sent["/api/gptRecommendation"].places, documents.slice(5));
});

test("오늘 횟수는 받은 기록에서 세고 예전 버전이 남긴 잠금은 무시한다", () => {
  const at = (time) => ({ timestamp: new Date(`${today}T${time}+09:00`).toISOString() });
  const yesterday = { timestamp: new Date(Date.parse(`${today}T00:00:00+09:00`) - 1).toISOString() };
  for (const [history, count] of [
    [[], 0], [[yesterday], 0], [[at("00:00:00"), yesterday], 1], [[at("23:59:59.999"), at("12:00:00"), yesterday], 2],
    [[at("12:00:00"), at("11:00:00"), at("10:00:00")], 3], [[null, {}, { timestamp: "이상한 값" }], 0],
  ]) {
    saved = new Map([["today-meal-date", today], ["today-meal-count", "3"], ["today_meal_history", JSON.stringify(history)]]);
    loadMealCount();
    assert.equal(get(mealCount), count, JSON.stringify(history));
  }
});

test("같은 인터넷의 한도에 걸리면 이 기기의 횟수는 그대로다", async () => {
  for (const url of ["/api/kakaoSearch", "/api/gptRecommendation"]) {
    const before = answers[url];
    answers[url] = [429, { error: "이 인터넷에서는 다 썼어.", reason: "network" }];
    await assert.rejects(fetchRecommendation(choice), { reason: "network" });
    assert.deepEqual([get(mealCount), get(searchLimitedOn)], [0, ""]);
    answers[url] = before;
  }
});

test("진행 중에 다시 불러도 요청은 한 번만 보낸다", async () => {
  await Promise.all([fetchRecommendation(choice), fetchRecommendation(choice)]);
  assert.deepEqual(calls, ["/api/kakaoSearch", "/api/gptRecommendation"]);
  assert.equal(get(mealCount), 1);
});

test("카카오 검색 한도는 추천 횟수를 다 쓴 것으로 저장하지 않는다", async () => {
  answers["/api/kakaoSearch"] = [429, { error: "오늘 사용 횟수를 다 썼어.", reason: "daily" }];
  await assert.rejects(fetchRecommendation(choice), { reason: "search" });
  assert.equal(get(searchLimitedOn), today);
  assert.equal(get(mealCount), 0);
  assert.equal(get(progress), "");
});

test("이 기기의 한도에 걸리면 그날은 다 쓴 것으로 저장하고, 다른 실패는 횟수를 그대로 둔다", async () => {
  answers["/api/gptRecommendation"] = [502, { error: "실패", reason: "upstream" }];
  await assert.rejects(fetchRecommendation(choice), { reason: "upstream" });
  assert.equal(get(mealCount), 0);
  answers["/api/gptRecommendation"] = [429, { error: "한도", reason: "daily" }];
  await assert.rejects(fetchRecommendation(choice), { reason: "daily" });
  mealCount.set(0);
  loadMealCount(); // 새로고침해도 유지
  assert.equal(get(mealCount), 3);
  saved.set("today-meal-limited", "2026-01-01"); // 다른 날의 한도
  loadMealCount();
  assert.equal(get(mealCount), 0);
});

test("자정을 넘겨 온 한도 응답은 새 날의 한도 기록을 덮지 않는다", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(`${today}T23:59:59+09:00`) });
  answers["/api/gptRecommendation"] = [429, { error: "한도", reason: "daily" }, () => {
    t.mock.timers.setTime(Date.parse(`${today}T23:59:59+09:00`) + 2000);
    saved.set("today-meal-limited", getKstDate());
  }];
  await assert.rejects(fetchRecommendation(choice), { reason: "daily" });
  assert.equal(saved.get("today-meal-limited"), getKstDate());
});

test("카카오 검색 중에 자정을 넘기면 GPT를 부르지 않고 아무것도 저장하지 않는다", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(`${today}T23:59:59+09:00`) });
  answers["/api/kakaoSearch"].push(() => t.mock.timers.setTime(Date.parse(`${today}T23:59:59+09:00`) + 2000));
  await fetchRecommendation(choice);
  assert.deepEqual(calls, ["/api/kakaoSearch"]);
  assert.equal(saved.has("today_meal_history"), false);
  assert.equal(get(mealCount), 0);
  assert.equal(get(progress), "");
});
