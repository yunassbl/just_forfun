<script>
  import { link } from "svelte-spa-router";
  import { fortuneStore } from "../../stores/fortune";
  import Face from "../shared/Face.svelte";

  $: score = $fortuneStore.luckScore;
  $: previous = $fortuneStore.prevLuckScore;
  $: fortune = $fortuneStore.fortune;
</script>

{#if fortune}
  {#if typeof score === "number"}
    <div class="score-heading">
      <div>
        <p>오늘의 행운 포인트</p>
        <p class="score" class:hundred={score === 100}>{score}<span>점</span></p>
      </div>
      <div class="mobile-only"><Face name="fortune" /></div>
    </div>
    <div class="track" aria-hidden="true"><div style:width="{score}%"></div></div>
    <p class="comparison">
      {#if typeof previous !== "number"}
        첫 기록이야. 내일은 얼마나 오를지 기대해보자!
      {:else if score > previous}
        지난 기록보다 +{score - previous}점! 상승세가 보여
      {:else if score < previous}
        지난 기록보다 {previous - score}점 내려왔어. 오늘은 차분하게 가보자
      {:else}
        지난 기록과 똑같은 점수야. 안정적인 하루가 될지도?
      {/if}
    </p>
  {/if}
  <div class="answer" aria-live="polite">
    <div class="fortune">
      {#if fortune.summary}<h2>{fortune.summary}</h2>{/if}
      <p>{fortune.body}</p>
    </div>
    {#if fortune.tip}
      <dl>
        <div><dt>이건 해봐</dt><dd>{fortune.tip}</dd></div>
        <div><dt>이건 조심</dt><dd>{fortune.caution}</dd></div>
        <div class="item">
          <dt>행운의 아이템</dt>
          <dd>
            <svg aria-hidden="true" viewBox="76 2 48 48" width="26" height="26"><path d="M100 2l7 17 17 7-17 7-7 17-7-17-17-7 17-7z" fill="var(--highlight)" /></svg>
            {fortune.item}
          </dd>
        </div>
      </dl>
    {/if}
  </div>
  <div class="mobile-only">
    <div class="actions">
      <a href="/" use:link class="primary">다른 것도 하러 가기</a>
      <p class="hint">오늘 운세는 다 봤어. 내일 또 와!</p>
    </div>
  </div>
{:else}
  <p class="preview" role="status">
    {#if $fortuneStore.loading}
      점괘 해석 중…
    {:else if typeof $fortuneStore.lastLuckScore === "number" && $fortuneStore.lastLuckScoreDate}
      {$fortuneStore.lastLuckScoreDate} 행운 포인트는 {$fortuneStore.lastLuckScore}점이었어.
    {:else}
      아직 기록이 없네. 첫 행운 포인트를 열어볼래?
    {/if}
  </p>
{/if}

<style>
  .score-heading {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    margin: 26px 0 4px;
    font-weight: 600;
  }
  .score { font: clamp(84px, 31.8vw, 124px)/1 var(--heading); color: var(--highlight); letter-spacing: -0.03em; }
  .score span { font-size: 40px; letter-spacing: 0; }
  .score-heading .mobile-only { width: min(34vw, 132px); margin-bottom: 18px; }
  .track, .track div { height: 18px; border-radius: 9px; background: var(--track); }
  .track div { background: var(--yellow); }
  .comparison { margin: 10px 0 24px; font-weight: 500; }
  .answer, dl { display: grid; gap: 10px; }
  .fortune, .preview, dl div { border-radius: 30px; background: var(--panel); }
  .fortune, .preview { padding: 24px 22px; font-size: 17px; line-height: 1.65; }
  .fortune h2 { margin-bottom: 12px; color: var(--accent); font-size: 26px; }
  .fortune p { white-space: pre-wrap; }
  dl { grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; }
  dl div { padding: 16px 18px 18px; }
  dt { font-size: 14px; font-weight: 600; color: var(--accent); }
  dd { margin: 6px 0 0; font-weight: 600; line-height: 1.5; }
  .item { grid-column: 1/-1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; }
  .item dd { display: flex; align-items: center; gap: 8px; margin: 0; font: 22px/1.3 var(--heading); }
  .preview { text-align: center; }
  .mobile-only { margin-top: auto; }
  @media (width < 900px) {
    .preview { display: none; }
    .hundred { font-size: min(25vw, 112px); }
  }
</style>
