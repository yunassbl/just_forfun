<script>
  import { onMount } from "svelte";

  const root = document.documentElement;
  let light = root.dataset.theme === "light";

  function updateBar() {
    const background = getComputedStyle(document.querySelector("main")).backgroundColor;
    document.querySelector('meta[name="theme-color"]').setAttribute("content", background);
  }

  function toggle() {
    light = !light;
    const theme = light ? "light" : "dark";
    root.dataset.theme = theme;
    updateBar();
    try {
      localStorage.setItem("just_forfun_theme", theme);
    } catch {
      // 저장할 수 없어도 열린 화면에서는 테마를 바꿀 수 있다.
    }
  }

  onMount(updateBar);
</script>

<button type="button" class="theme-toggle icon-button" aria-label={light ? "어두운 화면으로 바꾸기" : "밝은 화면으로 바꾸기"} on:click={toggle}>
  <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    {#if light}
      <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />
    {:else}
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19" />
    {/if}
  </svg>
</button>

<style>
  .theme-toggle { margin: 0 -10px 0 auto; }
</style>
