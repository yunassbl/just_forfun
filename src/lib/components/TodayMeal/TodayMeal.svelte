<script>
    import { onMount } from "svelte";
    import { link } from "svelte-spa-router";
    import { pendingRequest } from "../../api/dailyRequest.js";
    import PageWrapper from "../../layout/PageWrapper.svelte";
    import TodayMealResult from "./TodayMealResult.svelte";
    import { fetchRecommendation, foodTypes, loadMealCount, mealCount, progress, recommendation, searchLimitedOn } from "../../stores/mealStore";
    import { DAILY_LIMIT } from "../../utils/mealHistory.js";
    import { getKstDate } from "../../utils/today.js";
    import { runMenuAction } from "../../utils/menus.js";

    const today = getKstDate();
    const mealOptions = ["아침", "점심", "저녁", "야식"];
    const typeOptions = [...foodTypes, "랜덤"];

    let page;
    let choice = { meal: "", type: "" };
    let missing = "";
    let error = "";
    let editing = false;

    $: busy = Boolean($progress);
    $: hasResult = !editing && $recommendation.length > 0 && !busy;
    $: limitMessage = $mealCount >= DAILY_LIMIT ? "오늘 추천은 다 받았어. 내일 또 와!"
        : $searchLimitedOn === today ? "맛집 검색은 내일 또 할 수 있어!" : "";
    $: disabled = Boolean(limitMessage);

    function loadChoice() {
        choice = {
            meal: localStorage.getItem(`today_meal_${today}`) || "",
            type: localStorage.getItem(`today_type_${today}`) || "",
        };
    }

    function choose(key, value) {
        choice[key] = value;
        missing = "";
        // 다시 고르는 중에는 저장하지 않아야 아까 추천으로 돌아갈 때 그때 고른 값이 남는다.
        if (!editing) localStorage.setItem(`today_${key}_${today}`, value);
    }

    function editChoices() {
        editing = true;
        window.scrollTo(0, 0);
    }

    function showResult() {
        page.dismiss();
        editing = false;
        error = "";
        missing = "";
        loadChoice();
        window.scrollTo(0, 0);
    }

    function recommend() {
        loadMealCount();
        if (disabled || $mealCount >= DAILY_LIMIT) return;
        missing = !choice.meal ? "meal" : !choice.type ? "type" : "";
        if (missing) return page.ask(missing === "meal" ? "언제 먹을지 골라줘!" : "뭐 먹고 싶은지 골라줘!");
        return wait(fetchRecommendation({ ...choice }));
    }

    async function wait(request) {
        error = "";
        try {
            await request;
            if (page) showResult();
        } catch (err) {
            error = page?.fail(err, recommend) ?? "";
        }
    }

    onMount(() => {
        loadMealCount();
        loadChoice();
        const pending = pendingRequest(`meal_${today}`);
        if (!pending) return;
        choice = { ...pending.input };
        editing = $recommendation.length > 0;
        wait(pending.promise);
    });
</script>

<PageWrapper bind:this={page} name="meal" loading={busy} {hasResult} hint={busy ? "식사 추첨중…" : "식사 시간과 음식을 고르면 내 위치에서 1km 안의 맛집을 찾아줄게."}>
    <svelte:fragment slot="input">
        <div class="input-panel">
            <div>
                <h2 id="time">언제 먹어?</h2>
                <div class="choices" class:missing={missing === "meal"} role="group" aria-labelledby="time">
                    {#each mealOptions as option}
                        <button type="button" aria-pressed={choice.meal === option}
                            disabled={busy || disabled || hasResult} on:click={() => choose("meal", option)}>
                            {option}
                        </button>
                    {/each}
                </div>
            </div>
            <div>
                <h2 id="food">뭐 먹고 싶어?</h2>
                <div class="choices" class:missing={missing === "type"} role="group" aria-labelledby="food">
                    {#each typeOptions as option}
                        <button type="button" aria-pressed={choice.type === option}
                            disabled={busy || disabled || hasResult} on:click={() => choose("type", option)}
                            class:random={option === "랜덤"}>
                            {option}
                        </button>
                    {/each}
                </div>
            </div>
        </div>
        {#if hasResult}
            <div class="actions">
                <a href="/" use:link class={disabled ? "primary" : "secondary"}>다른 것도 하러 가기</a>
            </div>
        {:else}
            <div class="actions">
                {#if error}<p role="alert">{error}</p>{/if}
                {#if disabled}
                    <a href="/" use:link class="primary">다른 것도 하러 가기</a>
                {:else}
                    <button type="button" class="primary" on:click={() => runMenuAction(recommend)}
                        aria-busy={busy} disabled={busy}>
                        {busy ? "메뉴 고민중..." : "추천 받기"}
                    </button>
                {/if}
                {#if editing && !busy}
                    <button type="button" class="secondary" on:click={showResult}>아까 추천 다시 보기</button>
                {/if}
                <p class="hint" role="status">
                    {#if busy}{$progress}
                    {:else if disabled}{limitMessage}
                    {:else}오늘 {DAILY_LIMIT - $mealCount}번 남았어. 위치 권한이 필요해{/if}
                </p>
            </div>
        {/if}
    </svelte:fragment>

    <TodayMealResult {hasResult} remaining={DAILY_LIMIT - $mealCount} {limitMessage} {editChoices} notify={(message) => page?.notify(message)} />
</PageWrapper>

<style>
    .random { grid-column: span 2; }
</style>
