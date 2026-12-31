<script>
  export let label;
  let open = false;
</script>

<div>
  <button class="secondary" type="button" aria-expanded={open} on:click={() => open = !open}>
    {label}
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 9l7 7 7-7" />
    </svg>
  </button>
  {#if open}
    <section aria-label={label}><slot /></section>
  {/if}
</div>

<style>
  button { padding: 14px 18px; border-radius: 22px; justify-content: space-between; gap: 8px; }
  [aria-expanded="true"] svg { transform: rotate(180deg); }
  section { margin-top: 10px; text-align: left; }
</style>
