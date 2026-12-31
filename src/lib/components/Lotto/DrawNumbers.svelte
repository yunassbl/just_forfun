<script>
  import { ballColor } from "../../utils/ballColor.js";

  export let item;
  export let pension;
  export let latest = false;
  export let index = 0;
</script>

<div class="numbers" class:latest class:pension>
  {#if pension}
    <span class="group">{item.group}조</span>
    {#each item.number as digit}
      <span class="digit">{digit}</span>
    {/each}
  {:else}
    {#if !latest}<span class="index">{index + 1}</span>{/if}
    {#each item.numbers as number}
      <span class="ball" style:background="var({ballColor(number)})">{number}</span>
    {/each}
    {#if latest}
      <span class="plus">+</span>
      <span class="ball" style:background="var({ballColor(item.bonus)})">{item.bonus}</span>
    {/if}
  {/if}
</div>
{#if pension && latest}
  <div class="bonus">보너스 <span>{item.bonus}</span></div>
{/if}

<style>
  .numbers {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    font: 20px/1 var(--heading);
  }
  .numbers:not(.latest, .pension) { padding: 9px 0; }
  .index { font-size: 18px; width: 22px; flex: none; }
  .ball, .digit, .group { display: grid; place-items: center; min-width: 0; }
  .ball {
    flex: 0 1 42px;
    aspect-ratio: 1;
    border-radius: 50%;
    color: var(--ink);
  }
  .latest .ball { flex-basis: 38px; font-size: 18px; }
  .plus { flex: none; }
  .group, .digit { height: 42px; border-radius: 11px; }
  .group { flex: 0 0 50px; color: var(--ink); background: var(--yellow); }
  .digit { flex: 0 1 36px; background: var(--choice); font-size: 22px; }
  .bonus { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; font-weight: 600; }
  .bonus span { font: 22px var(--heading); letter-spacing: 2px; }
  @media (max-width: 365px) {
    .numbers { gap: 3px; }
    .ball, .latest .ball { font-size: 16px; }
  }
  @media (min-width: 900px) {
    .numbers { gap: 8px; font-size: clamp(16px, 2.4vw, 26px); }
    .numbers:not(.latest, .pension) { padding: 0; }
    .index { width: 24px; font-size: 22px; }
    .ball { flex-basis: 54px; }
    .latest { gap: 6px; }
    .latest .ball { flex-basis: 46px; font-size: clamp(16px, 2.4vw, 22px); }
    .group, .digit { height: 54px; font-size: 26px; }
    .group { flex-basis: 65px; }
    .digit { flex-basis: 46px; }
  }
</style>
