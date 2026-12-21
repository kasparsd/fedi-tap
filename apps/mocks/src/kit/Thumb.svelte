<script>
  // A generated picture standing in for a photo (no image assets in the mocks).
  // SwiftUI counterpart: AsyncImage / Image with .resizable().scaledToFill() in a clipped RoundedRectangle.
  /** @type {{ hue: number, scene?: string, radius?: string, label?: string, ratio?: string }} */
  let { hue, scene = "hills", radius = "0.7em", label = "", ratio = "1 / 1" } = $props();
  const a = $derived(`hsl(${hue} 70% 72%)`);
  const b = $derived(`hsl(${(hue + 40) % 360} 65% 52%)`);
  const c = $derived(`hsl(${(hue + 20) % 360} 55% 32%)`);
  const id = $props.id();
</script>

<svg
  class="thumb"
  viewBox="0 0 100 100"
  preserveAspectRatio="xMidYMid slice"
  style:border-radius={radius}
  style:aspect-ratio={ratio}
  role={label ? "img" : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : "true"}
>
  <defs>
    <linearGradient id="g{id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color={a} />
      <stop offset="1" stop-color={b} />
    </linearGradient>
  </defs>
  <rect width="100" height="100" fill="url(#g{id})" />
  {#if scene === "sea"}
    <circle cx="70" cy="34" r="9" fill="#fff" opacity=".8" />
    <rect y="58" width="100" height="42" fill={c} opacity=".75" />
    <path d="M0 66q12-5 25 0t25 0 25 0 25 0" stroke="#fff" opacity=".4" fill="none" stroke-width="1.5" />
  {:else if scene === "city"}
    <g fill={c} opacity=".85">
      <rect x="8" y="46" width="16" height="54" /><rect x="28" y="30" width="18" height="70" />
      <rect x="50" y="52" width="14" height="48" /><rect x="68" y="38" width="22" height="62" />
    </g>
  {:else if scene === "food"}
    <circle cx="50" cy="52" r="30" fill="#fff" opacity=".85" />
    <circle cx="50" cy="52" r="22" fill={c} opacity=".8" />
    <circle cx="42" cy="46" r="5" fill="#fff" opacity=".6" /><circle cx="58" cy="58" r="6" fill={a} />
  {:else if scene === "sky"}
    <ellipse cx="30" cy="34" rx="18" ry="7" fill="#fff" opacity=".7" />
    <ellipse cx="66" cy="24" rx="14" ry="5" fill="#fff" opacity=".6" />
    <rect y="72" width="100" height="28" fill={c} opacity=".8" />
    <rect x="62" y="62" width="14" height="12" fill={c} /><path d="M60 62l9-8 9 8z" fill={b} />
  {:else}
    <circle cx="72" cy="30" r="10" fill="#fff" opacity=".8" />
    <path d="M0 76 28 44 52 70 72 52 100 80V100H0z" fill={c} opacity=".85" />
    <path d="M0 88 34 66l30 22 36-14V100H0z" fill="#000" opacity=".25" />
  {/if}
</svg>

<style>
  .thumb {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
