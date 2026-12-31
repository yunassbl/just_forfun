<script>
  import { onMount } from "svelte";
  import { link } from "svelte-spa-router";
  import { pendingRequest } from "../../api/dailyRequest.js";
  import { fortuneStore, isValidName } from "../../stores/fortune";
  import { runMenuAction } from "../../utils/menus.js";
  import PageWrapper from "../../layout/PageWrapper.svelte";
  import FortuneResult from "./FortuneResult.svelte";

  let page;
  let name = "";
  let nameError = false;
  let missingVibe = false;
  let error = "";
  const vibes = [
    ["최고", "M8 20q12 14 24 0"],
    ["좋음", "M11 22q9 7 18 0"],
    ["보통", "M11 24h18"],
    ["나쁨", "M11 27q9-7 18 0"],
    ["최악", "M8 28q12-14 24 0"],
  ];

  function changeName(e) {
    name = e.currentTarget.value;
    const valid = isValidName(name.trim());
    if (valid || !name) nameError = false;
    fortuneStore.setField("name", valid ? name.trim() : "");
  }

  function chooseVibe(vibe) {
    missingVibe = false;
    fortuneStore.setField("vibe", vibe);
  }

  function draw() {
    nameError = !$fortuneStore.name;
    missingVibe = !nameError && !$fortuneStore.vibe;
    if (nameError) return page.ask(name.trim() ? "이름은 한글이나 영어로 2~10자만 돼!" : "이름부터 알려줘!");
    if (missingVibe) return page.ask("기분도 하나 골라줘!");
    return wait(fortuneStore.fetchFortune());
  }

  async function wait(request) {
    error = "";
    try {
      await request;
      name = $fortuneStore.name;
    } catch (err) {
      error = page?.fail(err, draw) ?? "";
    }
  }

  onMount(() => {
    fortuneStore.refresh();
    name = $fortuneStore.name;
    const pending = pendingRequest(`fortune_${$fortuneStore.date}`);
    if (pending) wait(pending.promise);
  });

  $: disabled = $fortuneStore.loading || hasResult;
  $: hasResult = Boolean($fortuneStore.fortune);
</script>

<PageWrapper bind:this={page} name="fortune" loading={$fortuneStore.loading} {hasResult}>
  <svelte:fragment slot="input">
    <div class="input-panel">
      <div>
        <label for="name">이름이 뭐야?</label>
        <input id="name" placeholder="예: 홍길동" {disabled} maxlength="10"
          value={name} on:input={changeName} on:blur={() => nameError = name !== "" && !$fortuneStore.name}
          autocomplete="name" aria-invalid={nameError} aria-describedby="name-rule" />
        <p id="name-rule" class:wrong={nameError}>한글이나 영어로 2~10자</p>
      </div>
      <div>
        <h2 id="vibe">기분이 어때?</h2>
        <div class="choices" class:missing={missingVibe} role="group" aria-labelledby="vibe">
          {#each vibes as [vibe, mouth]}
            <button type="button" aria-pressed={$fortuneStore.vibe === vibe} {disabled}
              on:click={() => chooseVibe(vibe)}>
              <svg aria-hidden="true" viewBox="0 0 40 34" width="40" height="34">
                <circle cx="11" cy="10" r="4" fill="currentColor" />
                <circle cx="29" cy="10" r="4" fill="currentColor" />
                <path d={mouth} fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
              </svg>
              {vibe}
            </button>
          {/each}
        </div>
      </div>
    </div>
    <div class="actions">
      {#if error}<p role="alert">{error}</p>{/if}
      {#if hasResult}
        <a href="/" use:link class="primary">다른 것도 하러 가기</a>
      {:else}
        <button class="primary" type="button" on:click={() => runMenuAction(draw)} {disabled}
          aria-busy={$fortuneStore.loading}>
          {$fortuneStore.loading ? "운세 뽑는중..." : "운세 보기"}
        </button>
      {/if}
      <p class="hint">{hasResult ? "오늘 운세는 다 봤어. 내일 또 와!" : "하루에 한 번만 볼 수 있어"}</p>
    </div>
  </svelte:fragment>
  <FortuneResult />
</PageWrapper>

<style>
  .input-panel { gap: 22px; }
  label { font: 20px var(--heading); }
  h2 { line-height: normal; }
  input {
    display: block;
    margin-top: 8px;
    width: 100%;
    height: 54px;
    padding: 0 18px;
    border: 2px solid var(--accent);
    border-radius: 18px;
    background: var(--field);
    font-size: 17px;
  }
  input::placeholder { color: var(--placeholder); opacity: 1; }
  input[aria-invalid="true"] { border-color: var(--error); }
  #name-rule { margin-top: 6px; font-size: 14px; }
  #name-rule.wrong { color: var(--error); font-weight: 600; }
  .choices { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
  .choices button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 12px 0 10px;
    border-radius: 18px;
    font-size: 15px;
  }
  @media (max-width: 324px) {
    .input-panel { padding-inline: 14px; }
    .choices { gap: 4px; }
  }
</style>
