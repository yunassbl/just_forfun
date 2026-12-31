<script>
  export let download = false;
</script>

<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
  <path d={download ? "M12 4v11M7 10.5l5 5 5-5M5 20h14" : "M12 15V4M7.5 8L12 3.5 16.5 8M5 12.5V20h14v-7.5"} />
</svg>

<style>
  svg { flex: none; margin-right: 10px; }
</style>
