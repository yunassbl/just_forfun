<script>
  import { tick } from "svelte";
  import { link } from "svelte-spa-router";
  import { menus, runMenuAction } from "../utils/menus.js";
  import Brand from "../components/shared/Brand.svelte";
  import Face from "../components/shared/Face.svelte";
  import Snackbar from "../components/shared/Snackbar.svelte";
  import ThemeToggle from "../components/shared/ThemeToggle.svelte";

  export let name;
  export let loading = false;
  export let hasResult = false;
  export let title = menus.find(item => item.name === name)?.title;
  export let intro = "";
  export let hint = "";

  // 다시 눌러도 소용없는 안내는 스낵바로 지나가지 않고 화면에 남긴다.
  const STAY = ["daily", "network", "busy", "unavailable", "location", "search"];
  let snackbar;
  $: if (loading) snackbar?.hide();

  export function notify(message, retry) {
    snackbar.show(message, retry);
  }

  export function dismiss() {
    snackbar.hide();
  }

  // 빠진 칸을 알려주고 그 칸으로 옮겨준다.
  export async function ask(message) {
    notify(message);
    await tick();
    layout?.querySelector('[aria-invalid="true"], .missing button')?.focus();
  }

  // 화면에 남길 안내면 문구를 돌려주고, 아니면 다시 하기가 붙은 스낵바를 띄운다.
  export function fail(err, retry) {
    if (STAY.includes(err.reason)) return err.message;
    notify(err.message, () => runMenuAction(retry));
    return "";
  }

  let layout;
  let wasLoading = false;
  $: {
    if (wasLoading && !loading && hasResult) {
      // 작은 화면에서 입력 폼을 보려고 스크롤했어도 새 결과는 처음부터 읽는다.
      tick().then(() => {
        if (layout?.isConnected) window.scrollTo(0, 0);
      });
    }
    wasLoading = loading;
  }
</script>

<main data-menu={name}>
  <div class="page">
    <header>
      <a class="back icon-button" href="/" use:link aria-label="홈으로">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </a>
      <a class="brand" href="/" use:link aria-label="홈으로"><Brand /></a>
      <ThemeToggle />
    </header>
    <Snackbar bind:this={snackbar} />

    <div bind:this={layout} class="layout" class:hasResult>
      <div class="controls">
        <div class="face"><Face {name} {loading} /></div>
        <div class="title">
          <h1>{title}</h1>
          {#if intro}<p>{intro}</p>{/if}
        </div>
        <div class="input"><slot name="input" /></div>
      </div>

      <div class="output">
        {#if !hasResult && hint}
          <p class="hint-panel">{hint}</p>
        {/if}
        <slot />
      </div>
    </div>
  </div>
</main>

<style>
  main { background: var(--page); padding: 14px 20px 28px; min-height: 100svh; }
  .page { max-width: 560px; margin: auto; position: relative; }
  header { height: 44px; display: flex; align-items: center; }
  .back { margin-left: -10px; }
  .brand, .title p, .hint-panel { display: none; }
  h1 { font-size: 26px; line-height: 1.2; }
  .layout, .controls, .input, .output { display: flex; flex-direction: column; min-width: 0; }
  .layout { min-height: calc(100svh - 86px); }
  .controls, .input, .hasResult .output { flex: 1; }
  .face { width: min(270px, 100%); margin: 30px auto 32px; }
  [data-menu="fortune"] .face { margin-block: 34px 36px; }
  @media (width < 900px) {
    .title {
      position: absolute;
      left: 40px;
      right: 40px;
      top: 0;
      height: 44px;
      display: flex;
      align-items: center;
    }
    .hasResult .controls { flex: none; }
    .hasResult .input, .hasResult .face { display: none; }
    [data-menu="lotto"] .hasResult .face { display: block; width: 196px; margin: 14px auto 16px; }
    [data-menu="pension"] .hasResult .face { display: block; width: 200px; margin: 10px auto 14px; }
    [data-menu="song"] .hasResult .face { display: block; width: 210px; margin: 14px auto -8px; }
    [data-menu="lotto"] .controls, [data-menu="pension"] .controls { flex: none; }
    [data-menu="lotto"] .output, [data-menu="pension"] .output { flex: 1; }
  }
  @media (min-width: 900px) {
    main { padding: 20px clamp(16px, 4vw, 56px) 48px; }
    .page { max-width: 1168px; }
    .back { display: none; }
    .brand { display: flex; align-items: center; }
    .layout { flex-direction: row; gap: 72px; align-items: flex-start; margin-top: 28px; min-height: 0; }
    .controls { flex: 1 1 360px; gap: 20px; }
    .output, .hasResult .output { flex: 1 1 480px; }
    .face, [data-menu="fortune"] .face { width: min(100%, 380px); margin: 0 auto; }
    .title { text-align: center; }
    /* 펼치는 칸이 길어져도 양쪽이 움직이지 않게, 가운데 정렬 대신 시작 위치를 정해둔다. */
    .layout:not(.hasResult) .output { margin-top: calc(186px + 1.1 * clamp(44px, 6vw, 72px)); }
    [data-menu="lotto"] .layout:not(.hasResult) .output, [data-menu="pension"] .layout:not(.hasResult) .output { margin-top: 80px; }
    [data-menu="lotto"] .hasResult .controls, [data-menu="pension"] .hasResult .controls { margin-top: 150px; }
    .controls:has(.input :global(.input-panel)) .face { max-width: 240px; }
    h1 { font-size: clamp(44px, 6vw, 72px); line-height: 1.1; color: var(--accent); }
    .title p { display: block; margin-top: 8px; font-size: 20px; line-height: 1.5; font-weight: 500; }
    .hint-panel { display: block; background: var(--panel); border-radius: 34px; padding: 36px; font-size: 20px; line-height: 1.6; text-align: center; }
  }
</style>
