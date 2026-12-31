<script>
  import Face from "../shared/Face.svelte";

  export let record;
</script>

<ul aria-label="오늘 한 메뉴">
  {#each record as { name, label, done } (name)}
    <li data-menu={name} class:done>
      <div><Face {name} asleep={!done} /></div>
      <span>{label}{#if !done}<span class="sr-only"> 아직</span>{/if}</span>
    </li>
  {/each}
</ul>

<style>
  ul { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
  li { display: grid; gap: 4px; justify-items: center; color: var(--placeholder); font-size: 13px; font-weight: 600; white-space: nowrap; }
  div { display: grid; place-items: center; width: 100%; aspect-ratio: 1; padding: 5px; border: 2px dashed var(--line); border-radius: 34%; }
  .done { color: var(--text); }
  .done div { border: 0; background: var(--tile, var(--panel)); }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
