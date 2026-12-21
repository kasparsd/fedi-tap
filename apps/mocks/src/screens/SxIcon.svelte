<script>
  // The FediTap toolbar button in Safari (Mac, iPad). States: grey (not checked / nothing to act on), pulsing grey
  // (checking), accent with an F, B or FB badge for a Fediverse post, a Bluesky post or both, or @ for a profile (found on the page), accent (found through your server), half accent
  // (only the author), grey with ! (couldn’t check), ✓ badge (already acted on). Words live in the popup.
  // WebExtension: `browser.action.setIcon` / `setBadgeText` per tab. The icon state is never the only signal.
  import { useWorld } from "../devices/context.js";
  import Mark from "../kit/Mark.svelte";
  import { iconState } from "./sx.js";

  /** @type {{ onclick?: () => void }} */
  let { onclick } = $props();
  const w = useWorld();
  const st = $derived(iconState(w));
  const fill = $derived(
    st.state === "author" ? "linear-gradient(90deg, var(--tint) 50%, var(--label3) 50%)" : ["page", "server", "acted"].includes(st.state) ? "var(--tint)" : "currentColor",
  );
</script>

<button class="sx {st.state}" aria-label="FediTap: {st.words}" title="FediTap: {st.words}" {onclick}>
  <span class="mark"><Mark size="1.35em" background={fill} /></span>
  {#if st.badge}<span class="badge" class:bad={st.badge === "!"} class:ok={st.badge === "✓"}>{st.badge}</span>{/if}
</button>

<style>
  .sx {
    position: relative;
    width: 2.2em;
    height: 2.2em;
    border: 0;
    border-radius: 0.5em;
    background: transparent;
    font: inherit;
    color: var(--label2);
    display: grid;
    place-items: center;
  }
  .mark {
    font-size: 1.35em;
    font-weight: 700;
    line-height: 1;
  }
  .page .mark,
  .server .mark {
    color: var(--tint);
  }
  .author .mark {
    background: linear-gradient(90deg, var(--tint) 50%, var(--label3) 50%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .acted .mark {
    color: var(--tint);
  }
  .checking .mark {
    animation: pulse 1s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.25;
    }
  }
  .badge {
    position: absolute;
    right: -0.1em;
    bottom: -0.05em;
    min-width: 1.15em;
    height: 1.15em;
    padding: 0 0.15em;
    box-sizing: border-box;
    border-radius: 0.6em;
    background: var(--tint);
    color: var(--on-tint);
    font-size: 0.62em;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .badge.bad {
    background: var(--red);
  }
  .badge.ok {
    background: var(--tint);
  }
</style>
