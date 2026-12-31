<script>
  import { onDestroy, onMount, tick } from "svelte";
  import { link } from "svelte-spa-router";
  import PageWrapper from "../../layout/PageWrapper.svelte";
  import { ballColor } from "../../utils/ballColor.js";
  import { menus } from "../../utils/menus.js";
  import { drawRecordImage } from "../../utils/recordImage.js";
  import { getKstDate } from "../../utils/today.js";
  import { getTodayRecord } from "../../utils/todayRecord.js";
  import Face from "../shared/Face.svelte";
  import ShareIcon from "../shared/ShareIcon.svelte";
  import MenuProgress from "./MenuProgress.svelte";

  const today = getKstDate();
  const dateLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "long", day: "numeric", weekday: "long", timeZone: "Asia/Seoul",
  }).format(new Date(today));
  const touch = matchMedia("(pointer: coarse)").matches;
  const routes = Object.fromEntries(menus.map(({ name, route }) => [name, route]));

  let page;
  let root;
  let record = getTodayRecord(today);
  let image; // 공유 창은 누른 직후에만 열 수 있어서 이미지를 미리 그려둔다.
  let preview = "";

  $: played = record.filter((item) => item.done);
  $: odd = (played.length - (played[0]?.score ? 1 : 0)) % 2; // 두 칸씩 놓고 하나가 남으면 넓게 편다.
  $: waiting = record.filter((item) => !item.done);
  $: status = `${dateLabel} · ${waiting.length ? `${record.length}개 중에 ${played.length}개 했어` : `${record.length}개 다 했어`}`;
  $: shareLabel = touch ? "이미지로 공유하기" : "이미지로 저장하기";

  async function prepare() {
    await tick();
    if (!root || !played.length) return;
    image = drawRecordImage(root.closest("main"), played, record.length, dateLabel);
    image.catch(() => {}); // 실패는 버튼을 눌렀을 때 알려준다.
  }

  function refresh() {
    const next = getTodayRecord(today);
    if (JSON.stringify(next) === JSON.stringify(record)) return;
    record = next;
    prepare();
  }

  async function share() {
    try {
      const file = new File([await image], `just-forfun-${today}.png`, { type: "image/png" });
      if (touch && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      URL.revokeObjectURL(preview);
      preview = URL.createObjectURL(file);
      if (touch) {
        // 메신저 안에서 열린 브라우저처럼 공유 창이 없는 곳에서는 직접 저장하게 보여준다.
        await tick();
        root.querySelector("figure").scrollIntoView({ block: "center" });
      } else {
        Object.assign(document.createElement("a"), { href: preview, download: file.name }).click();
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      page?.notify("이미지를 만들지 못했어. 다시 한 번 눌러줄래?");
      prepare();
    }
  }

  onMount(() => {
    prepare();
    // 이미지도 지금 테마의 색으로 그린다.
    const observer = new MutationObserver(prepare);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    window.addEventListener("menufinished", refresh);
    return () => {
      observer.disconnect();
      window.removeEventListener("menufinished", refresh);
    };
  });
  onDestroy(() => URL.revokeObjectURL(preview));
</script>

<svelte:window on:storage={refresh} on:focus={refresh} />

<PageWrapper bind:this={page} name="record" title="오늘의 기록!" hasResult intro={status}>
  <svelte:fragment slot="input">
    <MenuProgress {record} />
    <div class="buttons">
      {#if played.length}
        <button type="button" class="primary" on:click={share}><ShareIcon download={!touch} />{shareLabel}</button>
        <a href="/" use:link class="secondary">다른 것도 하러 가기</a>
        <p class="hint">이름, 위치, 가게 이름은 이미지에 안 들어가</p>
      {:else}
        <a href="/" use:link class="primary">놀러 가기</a>
      {/if}
    </div>
  </svelte:fragment>

  <div class="content" bind:this={root}>
    <h2>{played.length ? "오늘도 잘 놀았네!" : "아직 아무것도 안 했네?"}</h2>
    <p class="status mobile-only">{status}</p>
    <div class="progress mobile-only"><MenuProgress {record} /></div>

    {#if played.length}
      <ul class="results">
        {#each played as { name, label, score, title, detail, numbers }, i (name)}
          <li data-menu={name} class:lead={score} class:full={score || (odd && i === played.length - 1)}>
            <a href={routes[name]} use:link>
              <div class="top">
                <h3>{label}</h3>
                {#if !score}<div class="face"><Face {name} /></div>{/if}
              </div>
              <div>
                {#if score}
                  <p class="score">{score}<small>점</small></p>
                {:else if numbers}
                  <p class="balls">
                    {#each numbers as number}<span style:background="var({ballColor(number)})">{number}</span>{/each}
                  </p>
                {:else}
                  <p class="title">{title}</p>
                {/if}
                {#if detail}<p class="detail">{detail}</p>{/if}
              </div>
              {#if score}<div class="big-face"><Face {name} /></div>{/if}
            </a>
          </li>
        {/each}
      </ul>
    {/if}

    {#if waiting.length}
      <div class="waiting">
        <p>아직 안 한 거</p>
        <ul>
          {#each waiting as { name, label } (name)}
            <li data-menu={name}><a href={routes[name]} use:link><Face {name} />{label}</a></li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if preview && touch}
      <figure>
        <img src={preview} alt="오늘의 기록 이미지" />
        <figcaption class="hint">이미지를 꾹 눌러서 저장해줘. 안 되면 사파리나 크롬에서 열어봐!</figcaption>
      </figure>
    {/if}
  </div>

  <div class="actions mobile-only">
    {#if played.length}
      <button type="button" class="primary" on:click={share}><ShareIcon download={!touch} />{shareLabel}</button>
      <a href="/" use:link class="secondary">다른 것도 하러 가기</a>
      <p class="hint">이름, 위치, 가게 이름은 이미지에 안 들어가</p>
    {:else}
      <a href="/" use:link class="primary">놀러 가기</a>
    {/if}
  </div>
</PageWrapper>

<style>
  .buttons { display: grid; gap: 10px; margin-top: 22px; }
  h2 { margin-top: 18px; color: var(--highlight); font-size: min(10.3vw, 40px); line-height: 1.2; text-wrap: balance; }
  .status { margin: 6px 0 16px; font-weight: 500; }
  .results { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-top: 18px; }
  .full { grid-column: 1/-1; }
  .results a {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 14px;
    height: 100%;
    padding: 16px clamp(12px, 4.6vw, 18px) 18px;
    border-radius: 24px;
    background: var(--tile, var(--panel));
  }
  .results a:hover, .waiting a:hover { box-shadow: inset 0 0 0 3px var(--accent); }
  .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
  h3 { flex: none; color: var(--accent); font-size: 18px; line-height: 1.2; }
  .face { width: 74px; min-width: 0; margin: -2px -4px 0 0; }
  .title { font: 22px/1.3 var(--heading); text-wrap: balance; }
  .detail { margin-top: 4px; font-size: 14px; font-weight: 500; line-height: 1.45; text-wrap: balance; }
  .balls { display: flex; gap: 3px; }
  .balls span { display: grid; place-items: center; flex: 0 1 36px; aspect-ratio: 1; min-width: 0; border-radius: 50%; color: var(--ink); font: min(3.4vw, 14px)/1 var(--heading); }
  .lead a { position: relative; gap: 0; padding-right: min(40vw, 150px); }
  .lead .detail { font-size: 16px; font-weight: 600; }
  .score { color: var(--highlight); font: 68px/1.1 var(--heading); }
  small { font-size: 30px; }
  .big-face { position: absolute; right: 20px; top: 50%; width: min(30vw, 116px); translate: 0 -50%; }
  .waiting { display: flex; align-items: flex-start; gap: 8px; margin-top: 18px; }
  .waiting p { flex: none; line-height: 44px; font-weight: 600; }
  .waiting ul { flex: 1; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
  .waiting a { display: flex; align-items: center; gap: 8px; padding: 0 16px 0 12px; border-radius: 999px; background: var(--tile, var(--panel)); font-weight: 600; }
  .waiting a :global(svg) { width: 40px; }
  figure { margin: 24px 0 0; }
  img { display: block; width: 100%; border-radius: 24px; }
  figcaption { margin-top: 10px; }
  @media (min-width: 900px) {
    h2 { margin-top: 0; }
    .results { gap: 12px; margin-top: 16px; }
    .results a { padding: 20px 24px 22px; }
    .face { width: 110px; }
    .waiting ul { justify-content: flex-start; }
    .balls { gap: 4px; }
    .balls span { font-size: 18px; }
    .lead a { padding: 24px 240px 24px 30px; }
    .lead h3 { font-size: 20px; }
    .score { font-size: 88px; }
    .big-face { right: 30px; width: 210px; }
  }
</style>
