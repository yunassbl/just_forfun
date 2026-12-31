<script>
  import { onMount } from "svelte";
  import Router, { link, location } from "svelte-spa-router";
  import PageWrapper from "./lib/layout/PageWrapper.svelte";
  import { menus } from "./lib/utils/menus.js";
  import { getKstDate, watchKstDate } from "./lib/utils/today.js";
  import Home from "./lib/components/Home/Home.svelte";
  import FortuneForm from "./lib/components/Fortune/FortuneForm.svelte";
  import TodayMeal from "./lib/components/TodayMeal/TodayMeal.svelte";
  import TodayTmi from "./lib/components/Tmi/TodayTmi.svelte";
  import TodayLotto from "./lib/components/Lotto/TodayLotto.svelte";
  import PensionLotto from "./lib/components/Pension/PensionLotto.svelte";
  import TodaySong from "./lib/components/TodaySong/TodaySong.svelte";
  import TodayDilemma from "./lib/components/Dilemma/TodayDilemma.svelte";
  import TodayRecord from "./lib/components/Record/TodayRecord.svelte";

  const routes = {
    "/": Home,
    "/fortune": FortuneForm,
    "/meal": TodayMeal,
    "/tmi": TodayTmi,
    "/lotto": TodayLotto,
    "/pension": PensionLotto,
    "/music": TodaySong,
    "/dilemma": TodayDilemma,
    "/today": TodayRecord,
    "*": Home,
  };

  let today = getKstDate();
  onMount(() => watchKstDate(date => { today = date; }));

  // 메뉴는 처음 열릴 때 저장 기록을 읽는다. 접근이 거부된 경우에도 홈과 테마는 유지한다.
  function canReadHistory() {
    try {
      localStorage.getItem("jf_device_id");
      return true;
    } catch {
      return false;
    }
  }

  $: currentMenu = menus.find(menu => menu.route === $location);
</script>

{#key today}
  {#if currentMenu && !canReadHistory()}
    {#key currentMenu}
      <PageWrapper name={currentMenu.name}>
        <p role="alert">사이트 데이터가 차단돼서 오늘 기록을 읽을 수 없어. 브라우저 설정에서 이 사이트의 데이터 저장을 허용하고 다시 열어줘.</p>
        <div class="actions"><a class="primary" href="/" use:link>홈으로 돌아가기</a></div>
      </PageWrapper>
    {/key}
  {:else}
    <Router {routes} restoreScrollState />
  {/if}
{/key}
