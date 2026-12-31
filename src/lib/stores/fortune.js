import { get, writable } from "svelte/store";
import { dailyRequest } from "../api/dailyRequest.js";
import { getFortune } from "../api/getFortune_api.js";
import { getKstDate } from "../utils/today.js";

const SCORE_PREFIX = "fortune_score_";
const LAST_SCORE_DATE_KEY = "fortune:last_score_date";
const PREV_SCORE_DATE_KEY = "fortune:prev_score_date";
const TIMEOUT_MS = 25000;

export const isValidName = (name) => /^[가-힣a-zA-Z]{2,10}$/.test(name);

function readScoreFor(date) {
  if (!date) return null;
  const raw = localStorage.getItem(`${SCORE_PREFIX}${date}`);
  return raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
}

// 예전 기록에는 카드 없이 글만 있다.
function readFortune(date) {
  const body = localStorage.getItem(`fortune_result_${date}`);
  return body && { ...JSON.parse(localStorage.getItem(`fortune_cards_${date}`)), body };
}

function readToday() {
  const date = getKstDate();
  const last = localStorage.getItem(LAST_SCORE_DATE_KEY);
  const prev = localStorage.getItem(PREV_SCORE_DATE_KEY);
  return {
    date,
    name: localStorage.getItem(`fortune_name_${date}`) || "",
    vibe: localStorage.getItem(`fortune_vibe_${date}`) || "",
    fortune: readFortune(date),
    loading: false,
    luckScore: readScoreFor(date),
    prevLuckScore: readScoreFor(prev),
    prevLuckScoreDate: prev,
    lastLuckScore: readScoreFor(last),
    lastLuckScoreDate: last,
  };
}

function createFortuneStore() {
  const store = writable({
    date: "", name: "", vibe: "", fortune: null, loading: false,
    luckScore: null, prevLuckScore: null, prevLuckScoreDate: "", lastLuckScore: null, lastLuckScoreDate: "",
  });
  const { subscribe, update, set } = store;

  function refresh() {
    const state = get(store);
    if (state.loading && state.date === getKstDate()) return;
    set(readToday());
  }

  function setField(key, value) {
    const fieldKey = `fortune_${key}_${getKstDate()}`;
    if (value) localStorage.setItem(fieldKey, value);
    else localStorage.removeItem(fieldKey);
    update((s) => ({ ...s, [key]: value }));
  }

  async function fetchFortune() {
    if (get(store).date !== getKstDate()) refresh();
    const { date, name, vibe, fortune } = get(store);
    if (fortune || !isValidName(name) || !vibe) return;

    return dailyRequest(`fortune_${date}`, async () => {
      update((s) => ({ ...s, loading: true }));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        // 새로고침 전에 만든 답변을 받을 수도 있어 이름과 기분도 서버가 알려준 값으로 맞춘다.
        const answer = await getFortune({ name, vibe }, { signal: controller.signal });
        const previous = localStorage.getItem(LAST_SCORE_DATE_KEY);
        const { score, fortune: body, summary, tip, caution, item } = answer;
        localStorage.setItem(`${SCORE_PREFIX}${date}`, score ?? "");
        localStorage.setItem(`fortune_result_${date}`, body);
        localStorage.setItem(`fortune_cards_${date}`, JSON.stringify({ summary, tip, caution, item }));
        localStorage.setItem(`fortune_name_${date}`, answer.name);
        localStorage.setItem(`fortune_vibe_${date}`, answer.vibe);
        // 자정을 넘겨 끝난 요청이 새 날짜의 점수를 덮지 않게 한다.
        if (date !== getKstDate()) return;
        if (previous && previous !== date) localStorage.setItem(PREV_SCORE_DATE_KEY, previous);
        localStorage.setItem(LAST_SCORE_DATE_KEY, date);
        set(readToday());
      } catch (err) {
        if (date !== getKstDate()) return;
        update((s) => ({ ...s, loading: false }));
        throw err;
      } finally {
        clearTimeout(timer);
      }
    });
  }

  return { subscribe, setField, fetchFortune, refresh };
}

export const fortuneStore = createFortuneStore();
