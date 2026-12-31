import { get, writable } from "svelte/store";
import { callGptWithPlaces } from "../api/callGptWithPlaces.js";
import { dailyRequest } from "../api/dailyRequest.js";
import { getUserLocation } from "../utils/getUserLocation.js";
import { searchKakaoPlaces } from "../utils/kakaoSearch.js";
import { addMealHistory, countMeals, limitMeals } from "../utils/mealHistory.js";
import { getKstDate } from "../utils/today.js";

export const foodTypes = ["한식", "양식", "일식", "중식", "치킨", "분식"];
export const recommendation = writable([]);
export const mealHistory = writable([]);
export const mealCount = writable(0);
export const searchLimitedOn = writable(""); // 카카오 검색 한도에 걸린 날짜
export const progress = writable(""); // 추천을 찾는 동안에만 안내 문구가 들어 있다.

export function loadMealCount() {
  mealCount.set(countMeals(getKstDate()));
}

// 화면을 나갔다 와도 결과, 고른 값, 횟수가 어긋나지 않게 여기서 함께 저장한다.
export function fetchRecommendation(choice) {
  const today = getKstDate();
  return dailyRequest(`meal_${today}`, async () => {
    try {
      progress.set("위치 권한 확인 중...");
      const { latitude, longitude } = await getUserLocation();
      if (today !== getKstDate()) return;

      const type = choice.type === "랜덤" ? foodTypes[Math.floor(Math.random() * foodTypes.length)] : choice.type;
      progress.set(`내 위치에서 ${type} 맛집 찾는 중...`);
      const places = await searchKakaoPlaces(type, longitude, latitude).catch((err) => {
        // 검색 한도는 추천을 받은 횟수가 아니다.
        if (err.reason !== "daily") throw err;
        searchLimitedOn.set(today);
        throw Object.assign(new Error("오늘 맛집 검색을 너무 많이 했어. 내일 다시 와!"), { reason: "search" });
      });
      // 자정을 넘긴 요청이 새 날짜의 횟수를 쓰지 않게 한다.
      if (today !== getKstDate()) return;
      // 다시 추천받을 때는 방금 본 곳을 빼고 고른다. 이름이 같은 다른 가게도 있어서 지도 주소로 비교한다.
      const seen = get(recommendation).map((item) => item.url || item.name); // 예전 기록에는 이름만 있다.
      const fresh = places.filter(({ place_name, place_url }) =>
        !seen.includes(place_name) && !seen.includes(place_url?.replace("http:", "https:")));
      const items = await callGptWithPlaces(fresh.length >= 5 ? fresh : places, choice.meal);
      if (today !== getKstDate()) return;

      mealHistory.set(addMealHistory({ meal: choice.meal, type, address: "내 위치", method: "gps" }));
      localStorage.setItem(`today_meal_${today}`, choice.meal);
      localStorage.setItem(`today_type_${today}`, choice.type);
      localStorage.setItem(`today_meal_result_${today}`, JSON.stringify(items));
      recommendation.set(items);
      loadMealCount();
    } catch (err) {
      if (err.reason === "daily" && today === getKstDate()) {
        limitMeals(today);
        loadMealCount();
      }
      throw err;
    } finally {
      progress.set("");
    }
  }, choice);
}
