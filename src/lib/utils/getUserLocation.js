const MAX_ACCURACY_M = 1000; // 맛집 검색 반경(1km)과 같은 값

const MESSAGES = {
  denied: "위치 권한이 꺼져 있어. 브라우저에서 위치를 허용하고 다시 해줘.",
  imprecise: "위치가 너무 대략적으로 잡혀. 와이파이를 켜거나 휴대폰으로 해줘.",
  unavailable: "위치를 못 잡았어. 잠깐 있다가 다시 눌러줘.",
  unsupported: "이 브라우저는 위치 기능을 지원하지 않아.",
};

// 다시 눌러도 그대로인 문제는 reason을 붙여 안내를 화면에 남긴다.
function locationError(key) {
  return Object.assign(new Error(MESSAGES[key]), key === "unavailable" ? {} : { reason: "location" });
}

function readPosition(options) {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve(
          coords.accuracy <= MAX_ACCURACY_M
            ? { latitude: coords.latitude, longitude: coords.longitude }
            : { reason: "imprecise" }
        ),
      (err) => resolve({ reason: err.code === 1 ? "denied" : "unavailable" }),
      options
    );
  });
}

// 허용 직후 첫 위치는 실패하거나 대략적일 수 있어서 거부가 아니면 한 번 더 시도한다.
export async function getUserLocation() {
  if (!navigator.geolocation) throw locationError("unsupported");
  let result = await readPosition({ enableHighAccuracy: true, timeout: 10000 });
  if (result.reason && result.reason !== "denied") {
    await new Promise((r) => setTimeout(r, 500));
    result = await readPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }
  if (result.reason) throw locationError(result.reason);
  return result;
}
