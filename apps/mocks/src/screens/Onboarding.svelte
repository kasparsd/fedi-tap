<script>
  // First launch, two steps: connect an account (the app can't do anything without one, so it is the first real task), then
  // turn on FediTap in the Share sheet with a Try It button that opens the genuine share sheet. No feature tour, no licence
  // line (the App Store page carries MIT and Data Not Collected). Skip is always there.
  // SwiftUI: a NavigationStack with two steps (an @AppStorage "didOnboard" flag), Connect reused as-is; "Try It" is
  // ShareLink(item: sampleURL); a TipKit tip after the first manual share says "Move FediTap to Favorites".
  import { useDevice, useWorld } from "../devices/context.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import Connect from "./Connect.svelte";

  const w = useWorld();
  const d = useDevice();
  const page = $derived(w.ui.app.onboarding);
  const mac = $derived(d.idiom === "mac");
  const finish = () => {
    w.ui.app.onboarding = null;
    w.ui.app.tab = "open";
  };
  const tryIt = () => {
    w.ui.shareTarget = "post";
    w.ui.share = "system";
  };
</script>

{#if page === "welcome"}
  <div class="page">
    <div class="hero">
      <div class="mark"><AppIcon size="5em" /></div>
      <h1>Welcome to FediTap</h1>
      <p class="sub">Connect a Mastodon or Bluesky account to like, repost and reply from the Share sheet.</p>
    </div>
    <Connect chrome="page" />
  </div>
{:else}
  <div class="page">
    <div class="hero small">
      <span class="big"><Icon name="square.and.arrow.up" size="2.6em" /></span>
      <h1>Turn On FediTap in the Share Sheet</h1>
      <p class="sub">One time only.</p>
    </div>
    <ol class="steps">
      {#if mac}
        <li><span class="n">1</span><span>Choose <strong>Try It</strong>, then <strong>Edit Extensions…</strong> at the bottom of the menu.</span></li>
        <li><span class="n">2</span><span>Turn on <strong>FediTap</strong>.</span></li>
      {:else}
        <li><span class="n">1</span><span>Choose <strong>Try It</strong>, scroll the app row to the end and tap <strong>More</strong>.</span></li>
        <li><span class="n">2</span><span>Turn on <strong>FediTap</strong>. In <strong>Edit Actions…</strong>, add it to Favorites.</span></li>
      {/if}
    </ol>
    <div class="cta">
      <Button variant="bordered" size="large" icon="square.and.arrow.up" onclick={tryIt}>Try It</Button>
      <Button variant="borderedProminent" size="large" onclick={finish}>Continue</Button>
      <Button variant="plain" onclick={finish}>Skip</Button>
    </div>
  </div>
{/if}

<style>
  .page {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: calc(var(--safe-top, 0px) + 0.6em) 0 0;
    box-sizing: border-box;
    background: var(--bg-grouped);
    overflow: auto;
    max-width: 44em;
    margin: 0 auto;
    width: 100%;
  }
  .hero {
    text-align: center;
    padding: 0.8em var(--inset) 0.6em;
  }
  .hero.small {
    padding-top: 2.6em;
  }
  .mark {
    display: inline-flex;
  }
  .big {
    color: var(--tint);
    display: inline-flex;
  }
  h1 {
    margin: 0.5em 0 0.2em;
    font-size: 1.7em;
    line-height: 1.12;
    letter-spacing: -0.02em;
  }
  .sub {
    margin: 0 auto;
    max-width: 22em;
    color: var(--label2);
  }
  .steps {
    list-style: none;
    margin: 1.2em 0 0;
    padding: 0 calc(var(--inset) + 0.4em);
    display: flex;
    flex-direction: column;
    gap: 1.1em;
  }
  .steps li {
    display: flex;
    gap: 0.9em;
    align-items: flex-start;
  }
  .n {
    flex: none;
    width: 1.9em;
    height: 1.9em;
    border-radius: 50%;
    background: var(--fill3);
    color: var(--tint);
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 0.9em;
  }
  .cta {
    margin-top: auto;
    padding: 1.4em var(--inset) calc(var(--safe-bottom, 0px) + 0.8em);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5em;
  }
  .cta :global(.btn.large) {
    width: 100%;
    max-width: 24em;
  }
</style>
