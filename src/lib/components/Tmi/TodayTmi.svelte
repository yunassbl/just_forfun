<script>
    import { onMount } from "svelte";
    import { link } from "svelte-spa-router";
    import { getKstDate, newestFirst } from "../../utils/today.js";
    import { runMenuAction } from "../../utils/menus.js";
    import { dailyRequest, pendingRequest } from "../../api/dailyRequest.js";
    import { getTodayTmi } from "../../api/getTodayTmi";

    import PageWrapper from "../../layout/PageWrapper.svelte";
    import Face from "../shared/Face.svelte";
    import Disclosure from "../shared/Disclosure.svelte";
    import { splitComment, splitTmiCards } from "../../utils/tmiCards.js";

    const HISTORY_KEY = "todayTmi_history";
    const CATEGORY_KEY = "todayTmi_category";
    const categoryOptions = ["", "동물", "우주", "음식", "역사", "인체"];

    let page;
    let error = "";
    let text = "";
    let showTmi = false;
    let loading = false;
    let copied = false;
    let selectedCategory = "";
    let history = [];
    let mounted = false;
    const today = getKstDate();
    const todayKey = `todayTmi_${today}`;

    function loadHistory() {
        if (typeof localStorage === "undefined") return [];
        const raw = localStorage.getItem(HISTORY_KEY);
        if (!raw) return [];
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveHistory(next) {
        if (typeof localStorage === "undefined") return;
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    }

    function addHistoryEntry(entry) {
        // 그사이 다른 날짜의 기록이 저장됐을 수 있어 최신 목록에 합친다.
        const saved = loadHistory();
        const duplicate = saved.some(
            (item) =>
                item.text === entry.text &&
                item.date === entry.date &&
                item.category === entry.category
        );
        if (duplicate) return;

        const next = [entry, ...saved].sort(newestFirst).slice(0, 10);
        history = next;
        saveHistory(next);
    }

    onMount(() => {
        mounted = true;
        history = loadHistory();

        if (typeof localStorage !== "undefined") {
            const savedCategory = localStorage.getItem(CATEGORY_KEY);
            if (savedCategory !== null) {
                selectedCategory = savedCategory;
            }
        }

        const pending = pendingRequest(todayKey);
        if (!loadStoredTmi() && pending) wait(pending.promise);
    });

    function loadStoredTmi() {
        const saved = localStorage.getItem(todayKey);
        if (!saved?.trim()) return false;
        history = loadHistory();
        const card = history.find((entry) => entry.date === today && entry.text === saved);
        if (card) selectedCategory = card.category === "랜덤" ? "" : card.category;
        error = "";
        text = saved;
        showTmi = true;
        return true;
    }

    async function loadTmi() {
        if (showTmi || loading || loadStoredTmi()) return;
        await wait(dailyRequest(todayKey, async () => {
            // 새로고침 전에 만든 답변을 받을 수도 있어 분야는 서버가 알려준 값을 쓴다.
            const { tmi, category } = await getTodayTmi(selectedCategory);
            localStorage.setItem(todayKey, tmi);
            addHistoryEntry({
                id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                date: today,
                category: category || "랜덤",
                text: tmi,
            });
        }));
    }

    async function wait(request) {
        loading = true;
        error = "";
        try {
            await request;
            loadStoredTmi();
        } catch (err) {
            if (loadStoredTmi()) return;
            error = page?.fail(err, loadTmi) ?? "";
        } finally {
            loading = false;
        }
    }

    $: if (mounted && typeof localStorage !== "undefined") {
        localStorage.setItem(CATEGORY_KEY, selectedCategory || "");
    }

    async function copyTmi() {
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
            setTimeout(() => (copied = false), 2000);
        } catch {
            page?.notify("복사하지 못했어. 브라우저의 클립보드 권한을 확인해줘.");
        }
    }
</script>

<PageWrapper bind:this={page} name="tmi" {loading} hasResult={showTmi} hint="분야를 고르면 오늘의 TMI를 알려줄게.">
    <svelte:fragment slot="input">
        <div class="input-panel">
            <div>
                <h2 id="category">어떤 분야가 궁금해?</h2>
                <div class="choices" role="group" aria-labelledby="category">
                    {#each categoryOptions as category}
                        <button type="button" aria-pressed={selectedCategory === category}
                            disabled={loading || showTmi} on:click={() => selectedCategory = category}>
                            {category || "랜덤"}
                        </button>
                    {/each}
                </div>
            </div>
        </div>
        <div class="actions">
            {#if error}<p role="alert">{error}</p>{/if}
            {#if showTmi}
                <a href="/" use:link class="secondary">다른 것도 하러 가기</a>
            {:else}
                <button type="button" class="primary" on:click={() => runMenuAction(loadTmi)} aria-busy={loading} disabled={loading}>
                    {loading ? "불러오는 중..." : "오늘의 TMI 보기"}
                </button>
            {/if}
            <p class="hint">{showTmi ? "오늘 TMI는 끝! 내일 또 와" : "하루에 한 번만 볼 수 있어"}</p>
        </div>
    </svelte:fragment>

    {#if showTmi}
        <div class="result-heading">
            <h2>쓸데없는데 <br class="mobile-only" />신기해</h2>
            <div class="mobile-only"><Face name="tmi" /></div>
        </div>
        <ol class="cards" aria-live="polite">
            {#each splitTmiCards(text) as card}
                {@const { fact, comment } = splitComment(card.text)}
                <li>
                    {#if card.number}<span>{card.number}</span>{/if}
                    <div>
                        <p>{fact}</p>
                        {#if comment}<p class="bubble">{comment}</p>{/if}
                    </div>
                </li>
            {/each}
        </ol>
    {/if}

    <div class="actions">
        <Disclosure label="모은 TMI 카드">
            {#if history.length}
                <ul class="cards">
                    {#each history as entry}
                        <li>
                            <div class="record-meta">
                                <time datetime={entry.date}>{entry.date}</time>
                                <span>{entry.category || "랜덤"}</span>
                            </div>
                            {#each splitTmiCards(entry.text) as card}
                                <p>{card.number ? card.number + ". " : ""}{card.text}</p>
                            {/each}
                        </li>
                    {/each}
                </ul>
            {:else}
                <p class="record">아직 저장된 카드가 없어. 오늘 첫 기록을 남겨볼래?</p>
            {/if}
        </Disclosure>
        {#if showTmi}
            <button class="primary" type="button" on:click={copyTmi} aria-live="polite">
                {copied ? "복사 완료!" : "복사해서 써먹기"}
            </button>
            <a href="/" use:link class="secondary mobile-only">다른 것도 하러 가기</a>
            <p class="hint mobile-only">오늘 TMI는 끝! 내일 또 와</p>
        {/if}
    </div>
</PageWrapper>

<style>
    .choices { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .result-heading { margin-top: 14px; }
    .result-heading h2 { font-size: min(9.75vw, 38px); }
    .result-heading .mobile-only { width: min(39vw, 150px); flex: none; }
    ol li { display: flex; gap: 14px; }
    ol span { color: var(--accent); font: 34px/1 var(--heading); min-width: 22px; flex: none; }
    li p { line-height: 1.6; white-space: pre-line; }
    li .bubble { margin-top: 10px; line-height: 1.5; }
    ul p { margin-top: 10px; }
    @media (min-width: 900px) {
        .result-heading { margin-top: 0; }
    }
</style>
