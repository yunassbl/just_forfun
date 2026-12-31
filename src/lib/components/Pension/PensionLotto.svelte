<script>
import LotteryPage from '../Lotto/LotteryPage.svelte';
import { onMount } from 'svelte';
import { dailyRequest, pendingRequest } from '../../api/dailyRequest.js';
import { getKstDate } from '../../utils/today.js';
import { requestJson } from '../../api/request.js';
import { afterRoll, getLottoRecommendations } from '../../api/getLottoRecommendations';

let page;
let alreadyPickedPension = false;
let loadingStats = false;
let statsRequest;
let statsError = "";
let statsNotice = "";
let latestResult = null;
let groupFrequency = [];
let digitFrequency = [];
let recommendedSets = [];
let loadingRecommendation = false;
let recommendationError = "";

const STATS_CACHE_KEY = "pension_stats_cache";
const STATS_CACHE_TTL = 1000 * 60 * 60 * 24;
const GROUP_POOL_SIZE = 3;
const DIGIT_POOL_SIZE = 4;

const todayKey = `pension_${getKstDate()}`;

function normalizeSets(sets = []) {
    return sets
        .map((entry) => ({
            group: String(entry?.group || ""),
            number: String(entry?.number || "").replace(/\D/g, "").padStart(6, "0").slice(-6),
            comment: entry?.comment || "",
        }))
        .filter((entry) => /^[1-5]$/.test(entry.group) && /^\d{6}$/.test(entry.number));
}

function loadStoredRecommendation() {
    const stored = localStorage.getItem(todayKey);
    if (!stored) return;
    try {
        const parsed = JSON.parse(stored);
        if (parsed?.sets?.length) {
            recommendedSets = normalizeSets(parsed.sets);
            if (!recommendedSets.length) return;
            recommendationError = "";
            alreadyPickedPension = true;
        }
    } catch (err) {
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
    latestResult = payload.latest || null;
    groupFrequency = payload.groupFrequency || [];
    digitFrequency = payload.digitFrequency || [];
}

function getGroupCandidates() {
    return groupFrequency.slice(0, GROUP_POOL_SIZE).map((item) => item.group);
}

function getDigitCandidates() {
    return digitFrequency.map((items) =>
        items.slice(0, DIGIT_POOL_SIZE).map((item) => item.digit)
    );
}

function fetchPensionStats() {
    statsRequest = loadStats();
    return statsRequest;
}

async function loadStats() {
    loadingStats = true;
    statsError = "";
    statsNotice = "";
    const cached = readStatsCache();
    if (cached?.latest && cached.cachedAt && Date.now() - cached.cachedAt < STATS_CACHE_TTL) {
        applyStatsPayload(cached);
        loadingStats = false;
        return;
    }

    try {
        const data = await requestJson("/api/lottoHistory?type=pension");
        applyStatsPayload(data);
        if (data.latest) writeStatsCache(data);
    } catch (err) {
        if (cached?.latest) {
            applyStatsPayload(cached);
            statsNotice = "통계 업데이트는 실패했어. 최근 캐시로 보여줄게!";
        } else {
            statsError = err.message || "연금복권 정보를 불러오지 못했어.";
        }
    } finally {
        loadingStats = false;
    }
}

async function fetchRecommendations() {
    const groupCandidates = getGroupCandidates();
    const digitCandidates = getDigitCandidates();

    if (!groupCandidates.length || digitCandidates.length !== 6 || digitCandidates.some((items) => !items.length)) {
        page?.notify("후보 통계를 먼저 불러오는 중이야. 잠깐만 기다려줘!");
        return;
    }

    await wait(dailyRequest(todayKey, async () => {
        const data = await getLottoRecommendations([], {
            game: "pension",
            groupCandidates,
            digitCandidates,
        });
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
        alreadyPickedPension = true;
    } catch (err) {
        // 다른 탭에서 먼저 뽑은 번호가 있으면 안내 대신 그 번호를 보여준다.
        loadStoredRecommendation();
        if (alreadyPickedPension) return;
        recommendationError = page?.fail(err, handlePensionClick) ?? "";
    } finally {
        loadingRecommendation = false;
    }
}

async function handlePensionClick() {
    if (alreadyPickedPension || loadingRecommendation) return;
    // 통계를 갱신하는 동안 누른 다시 하기는 끝날 때까지 기다렸다가 이어간다.
    if (loadingStats) await statsRequest;
    loadStoredRecommendation();
    if (alreadyPickedPension) return;
    if (statsError) {
        await fetchPensionStats();
        loadStoredRecommendation();
        if (alreadyPickedPension || statsError) return;
    }
    await fetchRecommendations();
}

onMount(() => {
    loadStoredRecommendation();
    const pending = pendingRequest(todayKey);
    if (pending && !alreadyPickedPension) wait(pending.promise);
    fetchPensionStats();
});
</script>

<LotteryPage bind:this={page} name="pension" draw={handlePensionClick} retry={fetchPensionStats}
    {loadingStats} {statsNotice} {statsError} {loadingRecommendation} {recommendationError}
    {recommendedSets} {latestResult}>
    <div class="frequencies">
        <div class="groups">
            {#each groupFrequency as item}
                <span>{item.group}조 <small>{item.count}회</small></span>
            {/each}
        </div>
        {#each digitFrequency as items, index}
            <div>
                <strong>{index + 1}자리</strong>
                {#each items.slice(0, 4) as item}
                    <span>{item.digit} <small>{item.count}회</small></span>
                {/each}
            </div>
        {/each}
        <p>조는 상위 {GROUP_POOL_SIZE}개, 각 자리는 자주 나온 숫자 후보 안에서 조합해.</p>
    </div>
</LotteryPage>

<style>
    .frequencies { background: var(--panel); border-radius: 22px; padding: 14px; }
    .frequencies div { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); text-align: center; align-items: center; gap: 4px; margin-bottom: 8px; }
    span { background: var(--choice); padding: 6px 2px; border-radius: 12px; font-weight: 600; }
    .groups span { color: var(--ink); background: var(--yellow); }
    small { display: block; font-size: 13px; font-weight: 400; }
    p, strong { font-size: 14px; }
</style>
