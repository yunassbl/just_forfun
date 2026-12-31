<script>
  import { link } from "svelte-spa-router";
  import { runMenuAction } from "../../utils/menus.js";
  import PageWrapper from "../../layout/PageWrapper.svelte";
  import Disclosure from "../shared/Disclosure.svelte";
  import DrawNumbers from "./DrawNumbers.svelte";

  export let name;
  export let draw;
  export let retry;
  export let loadingStats;
  export let statsNotice;
  export let statsError;
  export let loadingRecommendation;
  export let recommendationError;
  export let recommendedSets;
  export let latestResult;
  export let latestError = "";

  let page;
  export const notify = (message) => page?.notify(message);
  export const fail = (err, retry) => page?.fail(err, retry) ?? "";

  $: pension = name === "pension";
  $: hasResult = recommendedSets.length > 0;
  $: loading = loadingStats || loadingRecommendation;
  $: intro = pension ? "자주 나온 조와 자리별 숫자로 5세트 뽑아줄게." : "자주 나온 번호 24개 안에서 5세트 뽑아줄게.";
</script>

<PageWrapper bind:this={page} {name} {hasResult} {loading} {intro} hint={hasResult ? "" : "번호를 뽑으면 여기에 다섯 세트가 나와. 재미로만 즐겨줘!"}>
  <svelte:fragment slot="input">
    {#if recommendationError}
      <p role="alert">{recommendationError}</p>
    {/if}
    {#if hasResult}
      <a class="primary" href="/" use:link>다른 것도 하러 가기</a>
      <p class="hint">오늘 번호는 다 뽑았어. 내일 또 와!</p>
    {:else}
      <p class="mobile-only notice">{intro}</p>
      <button type="button" class="primary" disabled={loading} aria-busy={loading} on:click={() => runMenuAction(draw)}>
        {loadingRecommendation ? "번호 조합 중..." : pension ? "연금 번호 뽑기" : "로또 번호 뽑기"}
      </button>
      {#if loadingRecommendation}
        <p class="notice" role="status">{pension ? "연금 번호 조합을 만드는 중..." : "추천 번호 조합을 만드는 중..."}</p>
      {:else}
        <p class="hint">하루에 한 번, 재미로만 즐겨줘!</p>
      {/if}
    {/if}
  </svelte:fragment>

  {#if hasResult}
    <section class="draw" class:pension aria-live="polite">
      <h2>오늘 뽑은 번호</h2>
      <ul>
        {#each recommendedSets as item, index}
          <li>
            <DrawNumbers {item} {index} {pension} />
            {#if item.comment}<p>{item.comment}</p>{/if}
          </li>
        {/each}
      </ul>
      <p>재미로만 즐겨줘!</p>
    </section>
  {/if}

  <section class="latest" class:pension>
    <div class="headline">
      <h2>최신 당첨번호</h2>
      {#if latestResult?.round}<span>{latestResult.round}회</span>{/if}
    </div>
    {#if loadingStats}
      <p role="status">최신 당첨번호 불러오는 중...</p>
    {:else if statsError || latestError}
      <p role="alert">{statsError || latestError}</p>
      <button class="secondary" type="button" on:click={retry}>통계 다시 불러오기</button>
    {:else if latestResult}
      <div class="latest-draw">
        <DrawNumbers item={latestResult} {pension} latest />
      </div>
    {:else}
      <p>최신 당첨번호가 아직 없어.</p>
    {/if}
    {#if statsNotice}<p role="status">{statsNotice}</p>{/if}
  </section>

  <div class="stats">
    <Disclosure label={pension ? "자주 나온 조와 숫자 보기" : "자주 나온 번호 Top 24 보기"}>
      {#if loadingStats}
        <p>{pension ? "연금복권 통계를 불러오는 중..." : "통계를 불러오는 중..."}</p>
      {:else if !statsError}
        {#if latestResult?.date}
          <p>추첨일 {String(latestResult.date).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3")}</p>
        {/if}
        <slot />
      {:else}
        <p>통계를 다시 불러와줘.</p>
      {/if}
    </Disclosure>
    {#if hasResult}
      <a class="primary mobile-only" href="/" use:link>다른 것도 하러 가기</a>
      <p class="hint mobile-only">오늘 번호는 다 뽑았어. 내일 또 와!</p>
    {/if}
  </div>
</PageWrapper>

<style>
  .primary { margin-block: 20px 10px; }
  .draw, .latest-draw { background: var(--panel); }
  .draw { border-radius: 30px; padding: 20px 18px 14px; }
  .draw h2 { font-size: 22px; line-height: normal; }
  .draw ul { margin: 6px 0; }
  .draw p, .stats p { font-size: 14px; }
  .draw.pension { padding: 20px 16px 16px; }
  .pension h2 { line-height: 1.3; }
  .draw.pension h2 { color: var(--accent); }
  .pension ul { display: grid; gap: 12px; margin: 12px 0 14px; }
  .latest { display: grid; gap: 10px; margin-top: 18px; }
  .headline { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; font-weight: 500; }
  .latest-draw { padding: 11px 14px; border-radius: 22px; }
  .pension .latest-draw { padding: 14px 16px; }
  .stats { margin-top: auto; padding-top: 18px; }
  .stats p { margin-bottom: 8px; }
  @media (min-width: 900px) {
    .draw, .draw.pension { border-radius: 34px; padding: 26px 28px 22px; }
    .draw h2 { font-size: 26px; line-height: 1.3; }
    .draw ul { display: grid; margin: 16px 0; gap: 14px; }
    .draw li p { margin-top: 6px; }
    .latest { background: var(--panel); padding: 18px 28px 20px; border-radius: 28px; gap: 12px; }
    .latest-draw, .pension .latest-draw { padding: 0; }
    .headline { font-size: 16px; }
    .headline h2 { font-size: 22px; }
  }
</style>
