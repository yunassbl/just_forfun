<script>
  export let home = false;
</script>

<span class="brand" class:home>
  <svg aria-hidden="true" viewBox="0 0 64 64" width="36" height="36">
    <rect width="64" height="64" rx="17" fill="var(--purple)" />
    <ellipse cx="20" cy="28" rx="11" ry="13" fill="var(--white)" />
    <ellipse cx="44" cy="28" rx="11" ry="13" fill="var(--white)" />
    <circle cx="23" cy="23" r="6.5" fill="var(--ink)" />
    <circle cx="47" cy="23" r="6.5" fill="var(--ink)" />
    <path d="M24 52q9 2 16-3.5" fill="none" stroke="var(--yellow)" stroke-width="5.5" stroke-linecap="round" />
  </svg>
  {home ? "그냥 재미로" : "그냥 뭐하지?"}
</span>

<style>
  .brand { display: flex; align-items: center; gap: 10px; font: 20px var(--heading); }
  @media (width < 900px) {
    .home { font-size: 18px; }
    .home svg { display: none; }
  }
</style>
