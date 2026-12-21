<script>
  // First launch: what FediTap does, connect the first account, turn it on in the Share sheet.
  // SwiftUI: a NavigationStack with three steps (an @AppStorage "didOnboard" flag), Connect reused as-is.
  import { useDevice, useWorld } from "../devices/context.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import Connect from "./Connect.svelte";

  const w = useWorld();
  const d = useDevice();
  const page = $derived(w.ui.app.onboarding);
  const mac = $derived(d.idiom === "mac");
  const features = [
    { i: "square.and.arrow.up", t: "Works in the Share sheet", s: "Like, repost, bookmark, reply or follow from the page you’re on." },
    { i: "lock", t: "Stays signed in", s: "Sign in once. Your accounts are kept safely on each device." },
    { i: "photo", t: "Share photos and quotes", s: "Turn a photo or selected text into a post in two taps." },
  ];
</script>

{#if page === "welcome"}
  <div class="page">
    <div class="hero">
      <div class="mark"><AppIcon size="5.4em" /></div>
      <h1>React to what you find</h1>
      <p class="sub">FediTap is the Share sheet for the Fediverse.</p>
    </div>
    <ul class="feat">
      {#each features as f}
        <li><span class="fi"><Icon name={f.i} size="1.6em" /></span><div><strong>{f.t}</strong><span>{f.s}</span></div></li>
      {/each}
    </ul>
    <div class="cta">
      <Button full variant="glassProminent" size="large" onclick={() => (w.ui.app.onboarding = "connect")}>Continue</Button>
      <p class="fine">Open source (MIT). No account with us, no tracking.</p>
    </div>
  </div>
{:else if page === "connect"}
  <Connect title="Connect your account" />
{:else}
  <div class="page">
    <div class="hero small">
      <h1>Turn on FediTap in the Share sheet</h1>
      <p class="sub">One time only.</p>
    </div>
    <ol class="steps">
      {#if mac}
        <li><span class="n">1</span><span>Open <strong>System Settings › Extensions › Sharing</strong>.</span></li>
        <li><span class="n">2</span><span>Turn on <strong>FediTap</strong>.</span></li>
        <li><span class="n">3</span><span>In Safari, choose <strong>Share › FediTap</strong>.</span></li>
      {:else}
        <li><span class="n">1</span><span>In Safari, tap <strong>Share</strong> <Icon name="square.and.arrow.up" />.</span></li>
        <li><span class="n">2</span><span>Scroll the app row to the end and tap <strong>More</strong>.</span></li>
        <li><span class="n">3</span><span>Turn on <strong>FediTap</strong>. Then tap <strong>Edit Actions…</strong> at the bottom and add FediTap to <strong>Favorites</strong> to keep it near the top.</span></li>
      {/if}
    </ol>
    <p class="fine">Coming in a later version: a Safari extension that shows when a page is on the Fediverse. It is optional and asks first.</p>
    <div class="cta">
      <Button full variant="glassProminent" size="large" onclick={() => { w.ui.app.onboarding = null; w.ui.app.tab = "open"; }}>Done</Button>
      <Button full variant="plain" onclick={() => { w.ui.app.onboarding = null; }}>I’ll do it later</Button>
    </div>
  </div>
{/if}

<style>
  .page {
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: calc(var(--safe-top, 0px) + 1.6em) calc(var(--inset) + 0.4em) calc(var(--safe-bottom, 0px) + 1em);
    box-sizing: border-box;
    background: var(--bg);
    overflow: auto;
    max-width: 38em;
    margin: 0 auto;
  }
  .hero {
    text-align: center;
    padding: 1.6em 0 1.4em;
  }
  .hero.small {
    padding-top: 2.4em;
  }
  .mark {
    display: inline-flex;
    filter: drop-shadow(0 8px 20px rgba(11, 107, 216, 0.35));
  }
  h1 {
    margin: 0.7em 0 0.2em;
    font-size: 1.9em;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
  .sub {
    margin: 0;
    color: var(--label2);
  }
  .feat {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 1.2em;
  }
  .feat li {
    display: flex;
    gap: 1em;
    align-items: flex-start;
  }
  .fi {
    color: var(--tint);
    width: 2em;
    flex: none;
    display: inline-flex;
    justify-content: center;
    padding-top: 0.1em;
  }
  .feat div {
    display: flex;
    flex-direction: column;
  }
  .feat span:not(.fi) {
    color: var(--label2);
    font-size: 0.92em;
  }
  .steps {
    list-style: none;
    margin: 0.6em 0 0;
    padding: 0;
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
    background: var(--tint-soft);
    color: var(--tint);
    display: grid;
    place-items: center;
    font-weight: 700;
    font-size: 0.9em;
  }
  .cta {
    margin-top: auto;
    padding-top: 1.4em;
    display: flex;
    flex-direction: column;
    gap: 0.4em;
  }
  .fine {
    margin: 0.3em 0 0;
    text-align: center;
    font-size: 0.8em;
    color: var(--label2);
  }
</style>
