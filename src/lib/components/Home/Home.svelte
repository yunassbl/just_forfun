<script>
  import { onDestroy, onMount } from "svelte";
  import { link } from "svelte-spa-router";
  import { getKstDate } from "../../utils/today.js";
  import { getDilemma } from "../../utils/dilemmas.js";
  import { menus, isMenuDone, pickMenu } from "../../utils/menus.js";
  import { getTodayRecord } from "../../utils/todayRecord.js";
  import Brand from "../shared/Brand.svelte";
  import Face from "../shared/Face.svelte";
  import ThemeToggle from "../shared/ThemeToggle.svelte";

  const today = getKstDate();
  const dateLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul",
  }).format(new Date(today));
  const dilemma = menus.find(item => item.name === "dilemma");
  const { options } = getDilemma(today);
  let remaining = availableMenus();
  let played = countPlayed();
  let suggestion = null;
  let spinning = false;
  let timer;

  function availableMenus() {
    return menus.filter(item => !isMenuDone(item.name, today));
  }

  // 뭐먹지는 한 번만 받아도 기록에 남는다.
  function countPlayed() {
    return getTodayRecord(today).filter(item => item.done).length;
  }

  function refresh() {
    remaining = availableMenus();
    played = countPlayed();
    if (!remaining.includes(suggestion)) suggestion = null;
  }

  function choose() {
    if (spinning) return;
    refresh();
    if (!remaining.length) return;
    const finish = () => {
      refresh();
      suggestion = pickMenu(remaining, suggestion);
      spinning = false;
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
    } else {
      spinning = true;
      timer = setTimeout(finish, 800);
    }
  }

  onMount(() => {
    window.addEventListener("menufinished", refresh);
    return () => window.removeEventListener("menufinished", refresh);
  });
  onDestroy(() => clearTimeout(timer));
</script>

<svelte:window on:storage={refresh} on:focus={refresh} />

<main>
  <header>
    <Brand home />
    <time datetime={today}>{dateLabel}</time>
    <ThemeToggle />
  </header>

  <section>
    <h1>그냥 뭐하지?</h1>
    <div class="pick">
      <div aria-live="polite">
        {#if !remaining.length}
          <span>오늘 할 거 다 했네!</span>
        {:else if spinning}
          <span>고르는 중...</span>
        {:else if suggestion}
          <a href="#{suggestion.route}" use:link>오늘은 {suggestion.short} 어때? 가보자!</a>
        {:else if played}
          <a href="/today" use:link>오늘 {played}개 했어! 기록 보기</a>
        {:else}
          <span>고민 줄이고, 재미는 크게.</span>
        {/if}
      </div>
      {#if remaining.length}
        <button class="primary" type="button" on:click={choose} disabled={spinning} aria-busy={spinning}>아무거나 골라줘</button>
      {:else}
        <a class="primary" href="/today" use:link>오늘 기록 보기</a>
      {/if}
    </div>
    <svg aria-hidden="true" viewBox="20 20 380 330" class:spinning>
      <g class="body">
        <path d="M124 20H296Q400 20 400 124V246Q400 350 296 350H124Q20 350 20 246V124Q20 20 124 20Z" fill="var(--hero)" />
        <path d="M374 46Q400 72 400 124V246Q400 350 296 350Q392 250 374 46Z" fill="var(--shadow)" />
      </g>
      {#each [136, 290] as x}
        <ellipse cx={x} cy="168" rx="74" ry="88" fill="var(--eye)" />
        <g style:transform-origin="{x}px 168px">
          <circle cx={x + 22} cy="132" r="43" fill="var(--ink)" />
          <circle cx={x + 37} cy="116" r="11" fill="var(--white)" />
        </g>
      {/each}
      <path d="M168 296q52 12 92-20" fill="none" stroke="var(--yellow)" stroke-width="26" stroke-linecap="round" />
    </svg>
  </section>

  <nav aria-label="메뉴">
    <a class="dilemma" data-menu="dilemma" href={dilemma.route} use:link>
      <div class="row">
        <h2>{dilemma.title}</h2>
        {#if !remaining.includes(dilemma)}
          <span>오늘 완료</span>
        {:else}
          <span class="limit">하루 1번</span>
        {/if}
      </div>
      <div class="options">
        <span>{options.a}</span>
        <Face name="dilemma" />
        <span>{options.b}</span>
      </div>
    </a>
    {#each menus.filter(menu => menu !== dilemma) as menu}
      <a data-menu={menu.name} href={menu.route} use:link>
        <div>
          <div class="row">
            <h2>{menu.title}</h2>
            {#if !remaining.includes(menu)}
              <span>오늘 완료</span>
            {:else}
              <span class="limit">하루 {menu.name === "meal" ? 3 : 1}번</span>
            {/if}
          </div>
          <p>{menu.description}</p>
        </div>
        <div class="face"><Face name={menu.name} /></div>
      </a>
    {/each}
  </nav>
</main>

<style>
  main {
    background: var(--background);
    min-height: 100svh;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto auto 1fr auto repeat(3, 1fr);
    gap: 10px;
    max-width: 700px;
    margin: auto;
    padding: 8px 16px 20px;
  }
  /* 큰 캐릭터 줄과 메뉴 세 줄이 같은 격자를 써서 크기가 늘 같다. 딜레마 줄만 내용 높이를 따른다. */
  header, section, nav { grid-column: 1/-1; }
  section, nav { display: grid; grid-template-columns: inherit; grid-template-rows: subgrid; gap: inherit; }
  section { grid-row: span 2; }
  nav { grid-row: span 4; }
  header { display: flex; align-items: center; gap: 2px; }
  time { font-size: 15px; font-weight: 500; margin-left: auto; }
  header :global(.theme-toggle) { margin-left: 0; }
  h1 { grid-column: 1/-1; font-size: clamp(48px, 15.4vw, 80px); line-height: 1; letter-spacing: -0.02em; }
  .pick { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
  [aria-live], [aria-live] a { display: flex; align-items: center; min-height: 44px; font-weight: 500; line-height: 1.45; text-wrap: balance; }
  [aria-live] a { text-decoration: underline; text-underline-offset: 4px; }
  .pick .primary { width: auto; padding: 13px clamp(10px, 14.6vw - 35px, 22px); font-size: 18px; }
  section svg { width: 100%; }
  .spinning g:not(.body) { animation: roll-eyes 0.8s ease-in-out; }
  nav a {
    background: var(--tile, var(--panel));
    border-radius: 24px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 13px 15px;
  }
  nav .dilemma {
    grid-column: 1/-1;
    gap: 0;
    background: linear-gradient(90deg, var(--left-dim) 50%, var(--right-dim) 50%);
  }
  .options { display: grid; grid-template-columns: minmax(0, 1fr) min(32vw, 124px) minmax(0, 1fr); align-items: center; gap: 6px; }
  .options span { font: 18px/1.25 var(--heading); text-wrap: balance; }
  .options span:last-child { text-align: right; }
  nav a:hover { box-shadow: inset 0 0 0 3px var(--accent); }
  .row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 2px 8px; }
  h2 { color: var(--accent); font-size: 20px; line-height: 1.2; }
  .row span { font-size: 14px; font-weight: 600; }
  .limit, nav p { display: none; }
  .face { width: min(100%, clamp(146px, 37.5vw, 210px)); margin: 0 auto; }
  @media (width < 900px) {
    /* 그림 비율이 줄 높이를 늘리지 않게 높이는 카드에 맞춘다. */
    section svg {
      grid-area: 2/1;
      height: 0;
      min-height: 100%;
      border-radius: 24px;
      background: radial-gradient(133% 173% at 0 10%, var(--hero) 74.7%, var(--shadow) 75%);
    }
    .body { display: none; }
  }
  @media (min-width: 900px) {
    main { display: block; max-width: none; padding: 24px clamp(16px, 4vw, 56px) 56px; }
    header, section, nav { width: 100%; max-width: 1168px; margin: 0 auto; }
    header { gap: 8px; }
    time { font-size: 16px; }
    section { grid-template: auto auto / repeat(auto-fit, minmax(300px, 1fr)); align-items: end; gap: 18px 16px; margin-bottom: 24px; }
    h1 { grid-column: 1 / -2; padding-top: 40px; font-size: clamp(56px, 9vw, 116px); }
    .pick { grid-column: 1 / -2; align-items: start; padding-bottom: 48px; gap: 18px; font-size: 22px; text-align: left; }
    .pick .primary { padding: 17px 32px; font-size: 22px; }
    section svg { grid-column: -2 / -1; grid-row: 1/3; }
    nav { grid-template: none / repeat(auto-fit, minmax(300px, 1fr)); grid-auto-rows: 1fr; gap: 16px; }
    nav a { gap: 18px; padding: 24px 26px 0; min-height: 290px; border-radius: 34px; }
    nav .dilemma { min-height: 210px; padding-bottom: 24px; }
    .options { flex: 1; grid-template-columns: minmax(0, 1fr) 236px minmax(0, 1fr); gap: 24px; }
    .options span { font-size: 40px; }
    h2 { font-size: 30px; }
    .limit, nav p { display: block; }
    nav p { margin-top: 4px; line-height: 1.5; }
    .face { width: min(78%, 270px); margin-bottom: 22px; }
  }
</style>
