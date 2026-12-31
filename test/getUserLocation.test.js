import { test } from "node:test";
import assert from "node:assert/strict";
import { getUserLocation } from "../src/lib/utils/getUserLocation.js";

const location = { latitude: 37.5, longitude: 127 };
const position = (accuracy) => ({ coords: { ...location, accuracy } });

function mockLocation(t, ...responses) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const calls = [];
  const geolocation = {
    getCurrentPosition(success, failure, options) {
      calls.push(options);
      const response = responses.shift();
      assert.ok(response, "예상하지 않은 위치 재시도");
      if (response.coords) success(response);
      else failure(response);
    },
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: responses.length ? { geolocation } : {},
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else delete globalThis.navigator;
  });
  return calls;
}

for (const accuracy of [500, 1000]) {
  test(`위치 오차 ${accuracy}m는 한 번에 허용한다`, async (t) => {
    const calls = mockLocation(t, position(accuracy));
    assert.deepEqual(await getUserLocation(), location);
    assert.deepEqual(calls, [{ enableHighAccuracy: true, timeout: 10000 }]);
  });
}

for (const [reason, first] of [
  ["위치 확인 실패", { code: 2 }],
  ["시간 초과", { code: 3 }],
  ["오차 1km 초과", position(1001)],
]) {
  test(`${reason} 후에는 한 번 더 조회해서 위치를 반환한다`, async (t) => {
    const calls = mockLocation(t, first, position(30));
    assert.deepEqual(await getUserLocation(), location);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  });
}

test("두 번 모두 부정확하면 위치 오차를 안내한다", async (t) => {
  const calls = mockLocation(t, position(2000), position(1001));
  await assert.rejects(getUserLocation(), { message: /위치가 너무 대략적으로 잡혀/, reason: "location" });
  assert.equal(calls.length, 2);
});

test("시간 초과 후에도 위치를 못 잡으면 위치 조회 실패를 안내한다", async (t) => {
  const calls = mockLocation(t, { code: 3 }, { code: 2 });
  await assert.rejects(getUserLocation(), (err) => /위치를 못 잡았어/.test(err.message) && !err.reason);
  assert.equal(calls.length, 2);
});

test("권한 거부 시 재시도 없이 권한 안내를 표시한다", async (t) => {
  const calls = mockLocation(t, { code: 1 });
  await assert.rejects(getUserLocation(), { message: /위치 권한이 꺼져 있어/, reason: "location" });
  assert.equal(calls.length, 1);
});

test("위치 기능이 없는 브라우저에는 지원 여부를 안내한다", async (t) => {
  mockLocation(t);
  await assert.rejects(getUserLocation(), { message: /위치 기능을 지원하지 않아/, reason: "location" });
});
