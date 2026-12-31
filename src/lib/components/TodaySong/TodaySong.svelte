<script>
    import { onMount } from "svelte";
    import { link } from "svelte-spa-router";

    import { dailyRequest, pendingRequest } from "../../api/dailyRequest.js";
    import { requestJson } from "../../api/request.js";
    import { getKstDate, newestFirst } from "../../utils/today.js";
    import { runMenuAction } from "../../utils/menus.js";

    import PageWrapper from "../../layout/PageWrapper.svelte";

    const today = getKstDate();
    const todayKey = `todaySong_${today}`;
    const HISTORY_KEY = "todaySong_history";

    let page;
    let missing = false;
    let mood = ""; // 오늘 기분
    let song = null; // 노래
    let loading = false; // 로딩
    let error = "";
    let history = [];

    const moods = ["기분좋은 🌤️", "잔잔한 🌙", "집중하고 싶은 🎧", "우울한 💧", "센치한 🌧", "신나는 🎉"];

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
        history = next;
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    }

    function loadStoredSong() {
        const saved = localStorage.getItem(todayKey);
        if (!saved) return false;
        try {
            const parsed = JSON.parse(saved);
            if (!parsed?.title?.trim()) return false;
            song = parsed;
            mood = parsed.mood || "";
            history = loadHistory();
            error = "";
            return true;
        } catch {
            return false;
        }
    }

    async function fetchSong() {
        if (loading || song || loadStoredSong()) return;
        missing = !mood;
        if (missing) return page.ask("어떤 분위기가 좋은지 골라줘!");
        await wait(dailyRequest(todayKey, async () => {
            const data = await requestJson("/api/todaySong", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mood }),
            });
            if (!data.title?.trim()) throw new Error("노래 추천을 불러오지 못했어.");
            // 새로고침 전에 만든 답변을 받을 수도 있어 분위기는 서버가 알려준 값을 쓴다.
            const result = { ...data, date: today };
            localStorage.setItem(todayKey, JSON.stringify(result));
            const previous = loadHistory().filter((item) => item.date !== today);
            saveHistory([result, ...previous].sort(newestFirst).slice(0, 7));
        }, mood));
    }

    async function wait(request) {
        loading = true;
        error = "";
        try {
            await request;
            loadStoredSong();
        } catch (err) {
            if (loadStoredSong()) return;
            error = page?.fail(err, fetchSong) ?? "";
        } finally {
            loading = false;
        }
    }

    onMount(() => {
        if (loadStoredSong()) return;
        history = loadHistory();
        const pending = pendingRequest(todayKey);
        if (!pending) return;
        mood = pending.input;
        wait(pending.promise);
    });

    function moodLabel(value = "") {
        return value.replace(/\s*\p{Extended_Pictographic}\uFE0F?$/u, "");
    }

    function songLabel({ title, artist }) {
        return artist ? `${title} - ${artist}` : title;
    }

    $: videoId = song?.url?.includes("watch?v=") ? song.url.split("v=")[1].split("&")[0] : "";
</script>

<PageWrapper bind:this={page} name="song" {loading} hasResult={Boolean(song)} hint="지금 기분에 어울리는 노래 한 곡을 골라줄게.">
    <svelte:fragment slot="input">
        <div class="input-panel">
            <div>
                <h2 id="mood">어떤 분위기가 좋아?</h2>
                <div class="choices" class:missing role="group" aria-labelledby="mood">
                    {#each moods as value}
                        <button type="button" aria-pressed={mood === value} disabled={loading || !!song}
                            on:click={() => { mood = value; missing = false; }}>{moodLabel(value)}</button>
                    {/each}
                </div>
            </div>
        </div>
        <div class="actions">
            {#if error}<p role="alert">{error}</p>{/if}
            {#if song}
                <a href="/" use:link class="secondary">다른 것도 하러 가기</a>
            {:else}
                <button type="button" class="primary" disabled={loading} aria-busy={loading} on:click={() => runMenuAction(fetchSong)}>
                    {loading ? "추천 중..." : "노래 추천 받기"}
                </button>
            {/if}
            <p class="hint">{song ? "오늘 추천은 끝! 내일 또 와" : "하루에 한 번만 추천받을 수 있어"}</p>
        </div>
    </svelte:fragment>

    {#if song}
        {#if videoId}
            <iframe src={`https://www.youtube.com/embed/${videoId}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen title={song.title}></iframe>
        {/if}
        <div class="track" aria-live="polite">
            <p>{moodLabel(song.mood)} 기분에 고른 오늘의 한 곡</p>
            <h2>{song.title}</h2>
            {#if song.artist}<p class="artist">{song.artist}</p>{/if}
            {#if song.comment}<p class="bubble">{song.comment}</p>{/if}
        </div>
        {#if song.url}
            <a class="primary" href={song.url} target="_blank" rel="noopener">유튜브로 듣기</a>
        {/if}
    {/if}
    <div class="actions">
        <section>
            <h2>최근 추천 플레이리스트</h2>
            {#if history.length}
                <ul>
                    {#each history as item}
                        <li>
                            {#if item.url}
                                <a href={item.url} target="_blank" rel="noopener">
                                    <span>{item.date} · {moodLabel(item.mood)}</span>
                                    {songLabel(item)}
                                </a>
                            {:else}
                                <span>{item.date} · {moodLabel(item.mood)}</span>
                                <strong>{songLabel(item)}</strong>
                            {/if}
                        </li>
                    {/each}
                </ul>
            {:else}
                <p>아직 기록이 없어. 첫 곡을 추천받아볼래?</p>
            {/if}
        </section>
        {#if song}
            <a href="/" use:link class="secondary mobile-only">다른 것도 하러 가기</a>
            <p class="hint mobile-only">오늘 추천은 끝! 내일 또 와</p>
        {/if}
    </div>
</PageWrapper>

<style>
    .choices { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    iframe { width: 100%; aspect-ratio: 16/9; flex: none; border-radius: 26px; border: 0; background: var(--choice); }
    .track { margin: 18px 0 16px; }
    .track h2 { margin-top: 4px; color: var(--accent); font-size: 30px; }
    .track p { font-weight: 500; }
    .track .artist { margin-top: 2px; font-size: 18px; font-weight: 600; }
    .track .bubble { margin-top: 12px; font-weight: 600; }
    section { padding: 18px 20px 8px; border-radius: 26px; background: var(--panel); }
    section p { margin: 16px 0; }
    ul { margin-top: 6px; }
    li { padding: 10px 0; font-size: 17px; font-weight: 600; }
    li span { display: block; font-size: 14px; font-weight: 400; }
    li a { display: block; }
    li a:hover { text-decoration: underline; }
</style>
