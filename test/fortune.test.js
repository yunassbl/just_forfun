import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { get } from "svelte/store";
import { fortuneStore } from "../src/lib/stores/fortune.js";
import { getKstDate } from "../src/lib/utils/today.js";

const today = getKstDate();
const cards = { summary: "좋은 날", tip: "산책", caution: "지각", item: "파란색 펜" };
let saved, reply, calls;

beforeEach((t) => {
  saved = new Map();
  calls = 0;
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, String(value)),
    removeItem: (key) => saved.delete(key),
  } });
  t.after(() => original ? Object.defineProperty(globalThis, "localStorage", original) : delete globalThis.localStorage);
  t.mock.method(globalThis, "fetch", async () => { calls += 1; return Response.json(...reply); });
});

function start(values = {}) {
  saved = new Map(Object.entries({ [`fortune_name_${today}`]: "홍길동", [`fortune_vibe_${today}`]: "좋음", ...values }));
  fortuneStore.refresh();
}

test("운세를 받으면 글은 예전 자리에, 카드는 따로 저장하고 다시 열어도 같다", async () => {
  start();
  reply = [{ name: "김철수", vibe: "최고", score: 88, fortune: "첫 문단\n둘째 문단", ...cards }];
  await fortuneStore.fetchFortune();
  const shown = get(fortuneStore);
  assert.deepEqual(shown.fortune, { ...cards, body: "첫 문단\n둘째 문단" });
  assert.deepEqual([shown.name, shown.vibe, shown.luckScore, shown.loading], ["김철수", "최고", 88, false]);
  assert.equal(saved.get(`fortune_result_${today}`), "첫 문단\n둘째 문단"); // 예전 화면도 읽는 자리
  fortuneStore.refresh();
  assert.deepEqual(get(fortuneStore), shown);
  await fortuneStore.fetchFortune();
  assert.equal(calls, 1);
});

test("글만 있는 예전 기록과 예전에 보관한 답변도 보여준다", async () => {
  start({ [`fortune_result_${today}`]: "예전 글", [`fortune_score_${today}`]: "77" });
  assert.deepEqual([get(fortuneStore).fortune, get(fortuneStore).luckScore], [{ body: "예전 글" }, 77]);
  start();
  reply = [{ success: true, name: "홍길동", vibe: "좋음", fortune: "보관한 글", model: "x" }];
  await fortuneStore.fetchFortune();
  assert.deepEqual([get(fortuneStore).fortune, get(fortuneStore).luckScore], [{ body: "보관한 글" }, null]);
});

test("결과 없이 남은 예전 잠금이나 한도 응답이 있어도 다시 볼 수 있다", async () => {
  start({ "fortune:last_date": today });
  for (const reason of ["network", "upstream"]) {
    reply = [{ error: "실패", reason }, { status: 429 }];
    await assert.rejects(fortuneStore.fetchFortune(), { reason });
    assert.deepEqual([get(fortuneStore).loading, get(fortuneStore).fortune], [false, null]);
  }
  reply = [{ name: "홍길동", vibe: "좋음", score: 60, fortune: "글", ...cards }];
  await fortuneStore.fetchFortune();
  assert.deepEqual([calls, get(fortuneStore).fortune.body], [3, "글"]);
});
