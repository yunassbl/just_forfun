<script>
    import { onMount } from "svelte";
    import { link } from "svelte-spa-router";
    import Face from "../shared/Face.svelte";
    import Disclosure from "../shared/Disclosure.svelte";
    import { recommendation, mealHistory } from "../../stores/mealStore";
    import { getMealHistory } from "../../utils/mealHistory";
    import { shareText } from "../../utils/share.js";
    import { getKstDate } from "../../utils/today.js";

    const today = getKstDate();
    export let hasResult;
    export let editChoices;
    export let remaining;
    export let limitMessage;
    export let notify;
    $: latest = $mealHistory[0];
    const CHEER = "응원 한 마디"; // 서버가 가게 목록 끝에 붙이는 인사

    onMount(() => {
        const savedRecommendation = localStorage.getItem(`today_meal_result_${today}`);
        try {
            const saved = JSON.parse(savedRecommendation || "[]");
            recommendation.set(Array.isArray(saved) ? saved : []);
        } catch {
            recommendation.set([]);
        }
        mealHistory.set(getMealHistory());
    });

    function formatHistoryLine(entry) {
        const date = entry?.timestamp ? new Date(entry.timestamp) : null;
        const timeText = date
            ? date.toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
            : "기록";
        return `${timeText} · ${entry?.meal || "-"} · ${entry?.type || "-"}`;
    }

    async function shareRecommendations() {
        if (!$recommendation.length) return;
        const body = $recommendation
            .filter((item) => item.name !== CHEER)
            .map((item, idx) => `${idx + 1}. ${item.name}${item.reason ? " - " + item.reason : ""}${item.url ? "\n" + item.url : ""}`)
            .join("\n");
        try {
            const copied = await shareText("오늘 뭐먹지 추천", `오늘 뭐먹지? 추천 리스트\n${body}`);
            if (copied) notify("추천 리스트를 복사했어! 친구에게 붙여넣으면 돼.");
        } catch (err) {
            if (err.name !== "AbortError") notify("공유하지 못했어. 다시 한 번 시도해줄래?");
        }
    }
</script>

{#if hasResult}
    <div class="result-heading">
        <div>
            <h2>여기 어때?</h2>
            <p>{latest ? `${latest.meal} · ${latest.type} · ` : ""}내 위치에서 1km</p>
        </div>
        <div class="mobile-only"><Face name="meal" /></div>
    </div>
    <ul class="cards" aria-live="polite">
        {#each $recommendation as item}
            {#if item.name === CHEER}
                <li class="bubble">{item.reason}</li>
            {:else}
                <li class="place">
                    <div>
                        <h3>{item.name}</h3>
                        <p class="where">{[item.category, item.distance && `내 위치에서 ${item.distance}m`].filter(Boolean).join(" · ")}</p>
                    </div>
                    {#if item.url}
                        <a href={item.url} target="_blank" rel="noopener" aria-label="{item.name} 지도 보기">
                            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M12 2a7.5 7.5 0 0 0-7.5 7.5C4.5 15 12 22 12 22s7.5-7 7.5-12.5A7.5 7.5 0 0 0 12 2zm0 10.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z" fill="currentColor" /></svg>
                            지도
                        </a>
                    {/if}
                    {#if item.reason}<p>{item.reason}</p>{/if}
                </li>
            {/if}
        {/each}
    </ul>
    {#if $recommendation.some((item) => item.url)}<p class="hint">여는 시간은 지도에서 확인하고 가!</p>{/if}
{/if}

<div class="actions">
    <Disclosure label="최근 추천 기록">
        {#if $mealHistory.length}
            <ul class="cards">
                {#each $mealHistory as entry}
                    <li class="record-meta">
                        {formatHistoryLine(entry)}
                        {#if entry.method}<span>{entry.method === 'gps' ? 'GPS' : 'IP'}</span>{/if}
                    </li>
                {/each}
            </ul>
        {:else}
            <p class="record">아직 저장된 기록이 없어. 오늘 첫 기록을 남겨볼래?</p>
        {/if}
    </Disclosure>
    {#if hasResult}
        <div class:pair={!limitMessage}>
            <button class="secondary" type="button" on:click={shareRecommendations}>친구랑 공유</button>
            {#if !limitMessage}
                <button class="primary" type="button" on:click={editChoices}>다시 추천 받기</button>
            {/if}
        </div>
        <a href="/" use:link class="mobile-only {limitMessage ? 'primary' : 'secondary'}">다른 것도 하러 가기</a>
        <p class="hint">{limitMessage || `오늘 ${remaining}번 남았어`}</p>
    {/if}
</div>

<style>
    .result-heading .mobile-only { width: min(31vw, 118px); flex: none; }
    h3 { font-size: 22px; color: var(--accent); }
    .place { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 12px; align-items: start; }
    .place > p { grid-column: 1/-1; }
    .where { font-size: 14px; font-weight: 600; }
    .place a { display: flex; align-items: center; gap: 4px; padding: 0 14px 0 10px; border-radius: 999px; background: var(--choice); font-size: 15px; font-weight: 600; }
    .place a:hover { box-shadow: inset 0 0 0 2px var(--text); }
    .cards > .bubble { padding: 10px 16px; border-radius: 4px 18px 18px; background: var(--choice); }
    .cards + .hint { margin-top: 14px; }
    .pair { display: grid; grid-template-columns: 1fr 1.4fr; gap: 10px; }
    .primary { font-size: 20px; }
</style>
