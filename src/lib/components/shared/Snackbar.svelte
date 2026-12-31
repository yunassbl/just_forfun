<script>
  import { onDestroy } from "svelte";

  let snack = null;
  let timer;

  export function hide() {
    clearTimeout(timer);
    snack = null;
  }

  export function show(message, retry) {
    clearTimeout(timer);
    snack = { message, retry };
    timer = setTimeout(hide, retry ? 8000 : 4000);
  }

  function runRetry() {
    const { retry } = snack;
    hide();
    retry();
  }

  onDestroy(() => clearTimeout(timer));
</script>

<div class="region" aria-live="assertive">
  {#key snack}
    {#if snack}
      <div class="snackbar">
        <p>{snack.message}</p>
        {#if snack.retry}<button type="button" on:click={runRetry}>다시 하기</button>{/if}
      </div>
    {/if}
  {/key}
</div>

<style>
  .region {
    position: fixed;
    inset: 66px 16px auto;
    z-index: 1;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .snackbar {
    display: flex;
    align-items: center;
    gap: 12px;
    width: min(100%, 440px);
    padding: 14px 18px;
    border-radius: 20px;
    background: var(--text);
    color: var(--background);
    box-shadow: 0 10px 28px #0009;
    font-weight: 600;
    line-height: 1.45;
    pointer-events: auto;
    animation: drop 0.2s ease-out;
  }
  p { flex: 1; }
  button {
    flex: none;
    padding: 0 14px;
    border-radius: 999px;
    background: var(--background);
    color: var(--text);
    font: 18px var(--heading);
  }
  button:focus-visible { outline-color: var(--background); }
  @keyframes drop { from { opacity: 0; transform: translateY(-12px); } }
</style>
