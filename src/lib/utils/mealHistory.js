export const DAILY_LIMIT = 3;
const HISTORY_KEY = "today_meal_history";
const LIMIT_KEY = "today-meal-limited"; // 서버가 이 기기의 3번을 다 썼다고 알려준 날짜
const readStorage = (key) => localStorage.getItem(key);

function safeParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return [];
  }
}

export function getMealHistory(read = readStorage) {
  const raw = read(HISTORY_KEY);
  if (!raw) return [];
  const data = safeParse(raw);
  return Array.isArray(data) ? data : [];
}

// 횟수를 따로 저장하지 않고 오늘 받은 기록을 센다. 서버가 다 썼다고 알려준 날은 못 받은 것까지 쓴 것으로 친다.
export function countMeals(date, read = readStorage) {
  return read(LIMIT_KEY) === date ? DAILY_LIMIT : countReceivedMeals(date, read);
}

export function countReceivedMeals(date, read = readStorage) {
  const start = Date.parse(`${date}T00:00:00+09:00`);
  return getMealHistory(read).filter((entry) => {
    const time = Date.parse(entry?.timestamp) - start;
    return time >= 0 && time < 24 * 60 * 60 * 1000;
  }).length;
}

export function limitMeals(date) {
  localStorage.setItem(LIMIT_KEY, date);
}

export function addMealHistory(entry) {
  const now = new Date().toISOString();
  const history = getMealHistory();
  const normalized = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    timestamp: entry?.timestamp || now,
    meal: entry?.meal || "",
    type: entry?.type || "",
    address: entry?.address || "",
    method: entry?.method || "",
  };

  const next = [normalized, ...history].slice(0, DAILY_LIMIT);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}
