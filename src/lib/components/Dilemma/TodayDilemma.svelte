<script>
  import { onMount } from "svelte";
  import { link } from "svelte-spa-router";
  import { dailyRequest, pendingRequest } from "../../api/dailyRequest.js";
  import { requestJson } from "../../api/request.js";
  import PageWrapper from "../../layout/PageWrapper.svelte";
  import { getDilemma } from "../../utils/dilemmas.js";
  import { countVotes, findDilemma, getDilemmaHistory, saveDilemma, votePercent } from "../../utils/dilemmaHistory.js";
  import { runMenuAction } from "../../utils/menus.js";
  import { shareText } from "../../utils/share.js";
  import { getKstDate } from "../../utils/today.js";
  import Disclosure from "../shared/Disclosure.svelte";
  import Face from "../shared/Face.svelte";
  import ShareIcon from "../shared/ShareIcon.svelte";

  const SIDES = ["a", "b"];
  const today = getKstDate();
  const todayKey = `dilemma_${today}`;
  const question = getDilemma(today);

  let page;
  let picking = "";
  let error = "";
  let entry = findDilemma(today);
  let history = getDilemmaHistory();

  $: options = entry?.options ?? question.options;
  $: total = entry ? countVotes(entry.votes) : 0;
  $: hint = entry ? "내일 새로운 딜레마로 또 와!" : "하루에 하나! 고르면 못 바꿔";
  $: past = history.filter(({ date }) => date !== today);

  function load() {
    const waiting = !entry;
    entry = findDilemma(today);
    history = getDilemmaHistory();
    if (waiting && entry) { // 다른 탭에서 먼저 골랐으면 이 탭에 떠 있던 안내는 필요 없다.
      error = "";
      page?.dismiss();
    }
    return Boolean(entry);
  }

  function send(choice) {
    return dailyRequest(todayKey, async () => {
      const result = await requestJson("/api/dilemma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: question.id, choice }),
      });
      // 응답을 못 받고 다시 고른 경우에는 서버가 처음 고른 답을 알려준다.
      saveDilemma({ date: today, ...question, ...result });
    }, choice);
  }

  async function pick(choice) {
    if (picking || load()) return;
    await wait(send(choice), choice);
  }

  async function wait(request, choice) {
    picking = choice;
    error = "";
    try {
      await request;
      load();
    } catch (err) {
      if (load()) return; // 다른 탭에서 먼저 골랐다.
      error = page?.fail(err, () => pick(choice)) ?? "";
    } finally {
      picking = "";
    }
  }

  onMount(() => {
    const pending = pendingRequest(todayKey);
    if (!entry && pending) wait(pending.promise, pending.input);
    // 다시 열 때마다 표를 새로 받아온다. 실패하면 저장된 표를 그대로 보여준다.
    else if (entry?.id === question.id) send(entry.choice).then(load, () => {});
  });

  async function share() {
    const { a, b } = options;
    try {
      const copied = await shareText("오늘의 딜레마", `오늘의 딜레마!\n${a} vs ${b}\n난 골랐어. 너는?\n${location.origin}/#/dilemma`);
      if (copied) page.notify("질문을 복사했어! 친구한테 붙여넣으면 돼.");
    } catch (err) {
      if (err.name !== "AbortError") page.notify("공유하지 못했어. 다시 한 번 시도해줄래?");
    }
  }
</script>

<!-- 다른 탭에서 고르거나 새 표를 받으면 이 탭도 맞춘다. -->
<svelte:window on:storage={load} on:focus={load} />

<!-- 고르기 전에도 오른쪽 칸이 주인공이라 늘 결과가 있는 화면으로 그린다. -->
<PageWrapper bind:this={page} name="dilemma" loading={Boolean(picking)} hasResult intro="하나만 골라야 한다면?">
  <svelte:fragment slot="input">
    <div class="side">
      <a href="/" use:link class="secondary">다른 것도 하러 가기</a>
      <p class="hint">{hint}</p>
    </div>
  </svelte:fragment>

  <div class="result-heading mobile-only">
    <h2>하나만 <br />골라야 한다면?</h2>
    <div><Face name="dilemma" loading={Boolean(picking)} /></div>
  </div>

  <div class="versus" class:done={Boolean(entry)}>
    {#each SIDES as side, i}
      {@const percent = entry && votePercent(entry.votes, side)}
      {@const mine = (entry?.choice ?? picking) === side}
      {#if i}<span class="vs" aria-hidden="true">VS</span>{/if}
      <button type="button" class={side} class:other={(entry || picking) && !mine} style:flex-grow={percent ?? 50}
        aria-pressed={mine} disabled={Boolean(entry || picking)} on:click={() => runMenuAction(() => pick(side))}>
        {#if entry}<span class="percent">{percent}<small>%</small></span>{/if}
        <span class="name">{options[side]}</span>
        {#if entry && mine}
          <span class="mine">
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            네가 고른 거
          </span>
        {/if}
      </button>
    {/each}
  </div>

  <div class="after" aria-live="polite">
    {#if error}<p role="alert">{error}</p>{/if}
    {#if entry}
      <p class="bubble">{entry.comments[entry.choice]}</p>
      <p>{total < 2 ? "네가 첫 번째야! 친구도 불러와" : `지금까지 ${total}명이 골랐어`}</p>
    {/if}
  </div>

  <div class="actions">
    {#if entry}
      <Disclosure label="지난 딜레마">
        {#if past.length}
          <ul class="cards">
            {#each past as item}
              <li>
                <div class="record-meta">
                  <time datetime={item.date}>{item.date}</time>
                  <span>{votePercent(item.votes, item.choice)}%</span>
                </div>
                <h3>{item.options[item.choice]}</h3>
                <p>{item.options.a} vs {item.options.b}</p>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="record">아직 지난 딜레마가 없어. 내일 또 와!</p>
        {/if}
      </Disclosure>
      <button type="button" class="primary" on:click={share}><ShareIcon />친구한테 물어보기</button>
      <a href="/" use:link class="secondary mobile-only">다른 것도 하러 가기</a>
    {/if}
    <p class="hint mobile-only">{hint}</p>
  </div>
</PageWrapper>

<style>
  .side { display: grid; gap: 10px; }
  .result-heading { align-items: center; }
  .result-heading h2 { font-size: min(8.8vw, 34px); }
  .result-heading div { width: min(33vw, 128px); flex: none; }
  .versus { display: flex; flex-direction: column; gap: 10px; flex: 1 0 396px; transition: flex-grow 0.5s ease-out; }
  .versus.done { flex-grow: 0; }
  .versus button {
    flex: 50 1 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
    min-height: auto; /* 0%여도 글자가 다 보이게 */
    padding: 12px 24px;
    border-radius: 30px;
    color: var(--ink);
    text-align: left;
    transition: flex-grow 0.5s ease-out, background 0.3s;
  }
  .a { background: var(--left); }
  .b { background: var(--right); }
  .versus .other { color: var(--text); }
  .a.other { background: var(--left-dim); }
  .b.other { background: var(--right-dim); }
  @media (hover: hover) {
    .versus button:enabled:hover { box-shadow: inset 0 0 0 4px var(--ink); }
  }
  .vs {
    z-index: 1;
    display: grid;
    place-items: center;
    flex: none;
    width: 64px;
    height: 64px;
    margin: -37px auto;
    border-radius: 50%;
    background: var(--page);
    color: var(--highlight);
    font: 24px/1 var(--heading);
  }
  .name { font: min(11.8vw, 46px)/1.2 var(--heading); text-wrap: balance; }
  .done .name { font-size: 24px; }
  .percent { font: min(15.4vw, 60px)/1 var(--heading); }
  small { font-size: 0.5em; }
  .mine { display: flex; align-items: center; gap: 6px; font-weight: 600; }
  .after { display: grid; gap: 10px; margin-top: 14px; font-size: 15px; font-weight: 500; }
  .after:empty { margin: 0; }
  .after .bubble { padding: 10px 16px; font-size: 16px; }
  h3 { margin-top: 6px; }
  @media (width < 900px) {
    /* 위 칸이 좁아도 VS가 글자를 가리지 않게 */
    .done .a { padding-bottom: 34px; }
  }
  @media (min-width: 900px) {
    .versus, .versus.done { flex: none; flex-direction: row; gap: 12px; height: 400px; }
    .versus button { align-items: center; gap: 10px; min-width: 190px; padding: 24px 20px; text-align: center; }
    .vs { margin: 28px -38px auto; }
    .name { font-size: 40px; }
    .done .name { font-size: 28px; }
    .percent { font-size: 72px; }
    .after { grid-template-columns: 1fr auto; align-items: center; margin-top: 16px; }
    .after [role="alert"] { grid-column: 1/-1; }
    .actions .primary { order: -1; }
  }
</style>
