<script>
  export let name;
  export let loading = false;
  export let asleep = false;
</script>

<svg aria-hidden="true" viewBox="0 0 200 122" class:loading>
  {#if asleep}
    <path d="M38 60q22 20 44 0M118 60q22 20 44 0" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" />
  {:else if name === "dilemma"}
    {#each [62, 138] as x, i}
      <ellipse cx={x} cy="48" rx="27" ry="31" fill="var(--eye)" />
      <g class="pupil" style:transform-origin="{x}px 48px">
        <circle cx={i ? 151 : 49} cy="50" r="14" fill="var(--ink)" />
      </g>
    {/each}
    <path d="M80 104q10-10 20 0t20 0" fill="none" stroke="var(--highlight)" stroke-width="9" stroke-linecap="round" />
  {:else if name === "record"}
    <path d="M73 0h54q31 0 31 31v60q0 31-31 31h-54q-31 0-31-31v-60q0-31 31-31z" fill="var(--hero)" />
    {#each [76, 123] as x}
      <ellipse cx={x} cy="49" rx="23" ry="27" fill="var(--eye)" />
      <circle cx={x + 7} cy="38" r="13" fill="var(--ink)" />
      <circle cx={x + 11} cy="33" r="3.5" fill="var(--white)" />
    {/each}
    <path d="M86 100q16 4 28-6" fill="none" stroke="var(--yellow)" stroke-width="8" stroke-linecap="round" />
  {:else if name === "fortune" || name === "meal"}
    {#if name === "fortune"}
      <path d="M100 2l7 17 17 7-17 7-7 17-7-17-17-7 17-7z" fill="var(--yellow)" />
      <path d="M88 112q12 8 24 0" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" />
    {:else}
      <path d="M66 88h68a34 32 0 0 1-68 0z" fill="var(--accent)" />
      <path d="M84 111q16-17 32 0q-16 16-32 0z" fill="var(--tongue)" />
    {/if}
    {#each [62, 138] as x, i}
      {@const y = name === "fortune" ? 66 : 42}
      <ellipse cx={x} cy={y} rx="27" ry="31" fill="var(--eye)" />
      <g class="pupil" style:transform-origin="{x}px {y}px" fill="var(--ink)">
        <circle class="dark" cx={i ? 135 : 65} cy="53" r="13" />
        <circle class="light" cx={x + (i ? -1 : 1) * (name === "fortune" ? 6 : 4)} cy={name === "fortune" ? 50 : 56} r="15" />
      </g>
    {/each}
  {:else if name === "tmi"}
    {#each [56, 144] as x}
      <circle cx={x} cy="54" r="38" fill="var(--eye)" stroke="var(--accent)" stroke-width="9" />
      <g class="pupil" style:transform-origin="{x}px 54px">
        <circle cx={x} cy={loading ? 42 : 54} r="10" fill="var(--ink)" />
      </g>
    {/each}
    <path d="M94 50q6-6 12 0" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" />
    <ellipse cx="100" cy="106" rx="9" ry="11" fill="var(--accent)" />
  {:else if name === "lotto"}
    {#each [58, 142] as x, i}
      <circle cx={x} cy="50" r="36" fill={i ? "var(--ball-blue)" : "var(--ball-yellow)"} />
      <g class="pupil" style:transform-origin="{x}px 50px">
        <circle cx={x + 8} cy="42" r="15" fill="var(--ink)" />
      </g>
    {/each}
    <path d="M76 106q8-9 16 0t16 0 16 0" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" />
  {:else if name === "pension"}
    {#each [62, 138] as x}
      <ellipse cx={x} cy="50" rx="27" ry="31" fill="var(--eye)" />
      <g class="pupil" style:transform-origin="{x}px 50px">
        <circle cx={x + 6} cy="56" r="15" fill="var(--ink)" />
      </g>
    {/each}
    <path d="M33 48a29 33 0 0 1 58 0zM109 48a29 33 0 0 1 58 0z" fill="var(--lid)" />
    <path d="M33 48h58M109 48h58M74 98q28 20 52-6" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round" />
  {:else if name === "song"}
    <path d="M22 66a78 58 0 0 1 156 0" fill="none" stroke="var(--accent)" stroke-width="12" />
    <rect x="6" y="54" width="30" height="50" rx="14" fill="var(--headphones)" />
    <rect x="164" y="54" width="30" height="50" rx="14" fill="var(--headphones)" />
    {#if loading}
      {#each [68, 132] as x}
        <circle cx={x} cy="64" r="20" fill="var(--eye)" />
        <g class="pupil" style:transform-origin="{x}px 64px">
          <circle cx={x} cy="55" r="9" fill="var(--ink)" />
        </g>
      {/each}
    {:else}
      <path d="M54 70q14-20 28 0M118 70q14-20 28 0" fill="none" stroke="var(--music-eye)" stroke-width="9" stroke-linecap="round" />
    {/if}
    <path d="M82 92h36a18 20 0 0 1-36 0z" fill="var(--accent)" />
  {/if}
</svg>

<style>
  svg { width: 100%; }
  .light, :global([data-theme="light"]) .dark { display: none; }
  :global([data-theme="light"]) .light { display: block; }
  .loading .pupil { animation: roll-eyes 0.8s ease-in-out infinite; }
</style>
