<script>
import LotteryPage from './LotteryPage.svelte';
import { onMount } from 'svelte';
import { dailyRequest, pendingRequest } from '../../api/dailyRequest.js';
import { getKstDate } from '../../utils/today.js';
import { requestJson } from '../../api/request.js';
import { afterRoll, getLottoRecommendations } from '../../api/getLottoRecommendations';

let page;
let alreadyPickedLotto = false;
let topNumbers = [];
let statsError = "";
let statsNotice = "";
let loadingStats = false;
let statsRequest;
let recommendedSets = [];
let loadingRecommendation = false;
let recommendationError = "";
let statsRangeStart = 1;
let statsRangeEnd = null;
const RANDOM_POOL_SIZE = 16;
let latestResult = null;
let latestError = "";
const STATS_CACHE_KEY = "lotto_stats_cache";
const STATS_CACHE_TTL = 1000 * 60 * 60 * 24;

const normalizeSets = (sets = []) =>
    sets.map((entry) => ({
        ...entry,
        numbers: (entry.numbers || []).slice().sort((a, b) => a - b),
    }));

function pickRandomCandidates(numbers) {
    const arr = numbers.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const limit = Math.min(RANDOM_POOL_SIZE, arr.length);
    return arr.slice(0, limit);
}

const todayKey = `lotto_${getKstDate()}`;

function loadStoredRecommendation() {
    const stored = localStorage.getItem(todayKey);
    if (!stored) return;
    try {
        const parsed = JSON.parse(stored);
        if (parsed?.sets?.length) {
            recommendedSets = normalizeSets(parsed.sets);
            if (!recommendedSets.length) return;
            recommendationError = "";
            alreadyPickedLotto = true;
        }
    } catch (err) {
        console.warn("stored lotto data parse error", err);
        localStorage.removeItem(todayKey);
    }
}

function storeRecommendation(sets) {
    localStorage.setItem(todayKey, JSON.stringify({ sets }));
}

function readStatsCache() {
    const raw = localStorage.getItem(STATS_CACHE_KEY);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (err) {
        localStorage.removeItem(STATS_CACHE_KEY);
        return null;
    }
}

function writeStatsCache(payload) {
    localStorage.setItem(
        STATS_CACHE_KEY,
        JSON.stringify({ ...payload, cachedAt: Date.now() })
    );
}

function applyStatsPayload(payload) {
    topNumbers = payload.statsTop || [];
    statsRangeStart = payload.start ?? 1;
    statsRangeEnd = payload.end ?? null;
    latestResult = payload.latest || null;
    latestError = payload.latestError || "";
}

function fetchTopStats() {
    statsRequest = loadStats();
    return statsRequest;
}

async function loadStats() {
    loadingStats = true;
    statsError = "";
    statsNotice = "";
    latestError = "";
    const cached = readStatsCache();
    if (cached?.latest && cached.cachedAt && Date.now() - cached.cachedAt < STATS_CACHE_TTL) {
        applyStatsPayload(cached);
        loadingStats = false;
        return;
    }
    try {
        const data = await requestJson(`/api/lottoHistory?start=1&limit=24`);
        applyStatsPayload(data);
        if (data.latest) writeStatsCache(data);
    } catch (err) {
        if (cached?.latest) {
            applyStatsPayload(cached);
            statsNotice = "통계 업데이트에 실패했어. 최근 캐시로 보여줄게!";
        } else {
            statsError = err.message || "번호 통계를 불러오지 못했어요.";
        }
    } finally {
        loadingStats = false;
    }
}

async function fetchRecommendations() {
    if (!topNumbers.length) {
        page?.notify("후보 숫자를 먼저 불러오는 중이야. 잠시 후에 다시 시도해줘!");
        return;
    }
    await wait(dailyRequest(todayKey, async () => {
        const selectedPool = pickRandomCandidates(topNumbers);
        const candidateNumbers = selectedPool.map((n) => n.number);
        const data = await getLottoRecommendations(candidateNumbers);
        const sets = normalizeSets(data.sets || []);
        if (!sets.length) throw new Error("추천 번호를 받지 못했어.");
        storeRecommendation(sets);
        return sets;
    }));
}

async function wait(request) {
    loadingRecommendation = true;
    recommendationError = "";
    try {
        recommendedSets = await afterRoll(request);
        alreadyPickedLotto = true;
    } catch (err) {
        // 다른 탭에서 먼저 뽑은 번호가 있으면 안내 대신 그 번호를 보여준다.
        loadStoredRecommendation();
        if (alreadyPickedLotto) return;
        recommendationError = page?.fail(err, handleLottoClick) ?? "";
    } finally {
        loadingRecommendation = false;
    }
}

async function handleLottoClick() {
    if (alreadyPickedLotto || loadingRecommendation) return;
    // 통계를 갱신하는 동안 누른 다시 하기는 끝날 때까지 기다렸다가 이어간다.
    if (loadingStats) await statsRequest;
    loadStoredRecommendation();
    if (alreadyPickedLotto) return;
    if (statsError) {
        await fetchTopStats();
        loadStoredRecommendation();
        if (alreadyPickedLotto || statsError) return;
    }
    await fetchRecommendations();
}

onMount(() => {
    loadStoredRecommendation();
    const pending = pendingRequest(todayKey);
    if (pending && !alreadyPickedLotto) wait(pending.promise);
    fetchTopStats();
})
</script>

<LotteryPage bind:this={page} name="lotto" draw={handleLottoClick} retry={fetchTopStats}
    {loadingStats} {statsNotice} {statsError} {loadingRecommendation} {recommendationError}
    {recommendedSets} {latestResult} {latestError}>
    {#if statsRangeEnd}
        <p>{statsRangeStart}회~{statsRangeEnd}회 기준</p>
    {/if}
    <ul>
        {#each topNumbers as item}
            <li><span>{item.number}</span> {item.count}회</li>
        {/each}
    </ul>
</LotteryPage>

<style>
    ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px; margin-top: 12px; }
    li { display: flex; align-items: center; justify-content: space-between; background: var(--panel); padding: 10px; border-radius: 14px; font-size: 14px; }
    span { font: 22px var(--heading); color: var(--accent); }
</style>
