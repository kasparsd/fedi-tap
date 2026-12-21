<script>
  // The app the person is in when they share: Safari, with a page and its Share button. Context only; the real
  // app never draws this. iPhone: bottom address bar and page menu. iPad and Mac: toolbar with the address field
  // at the top, the FediTap extension button (1.1) and a page context menu (Mac).
  // SwiftUI note: none — this is the system's own UI, shown so the flow reads from the person's point of view.
  import { useDevice, useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import Mark from "../kit/Mark.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Toast from "../kit/Toast.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import SafariPopup from "./SafariPopup.svelte";
  import SxIcon from "./SxIcon.svelte";
  import SafariMac from "./SafariMac.svelte";
  import WebPage from "./WebPage.svelte";
  import { iconState } from "./sx.js";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const d = useDevice();
  const t = $derived(w.target(w.ui.hostTarget));
  const host = $derived(t?.url.replace("https://", "").split("/")[0] ?? "");
  const sx = $derived(w.ui.sx);
  const st = $derived(iconState(w));
  const share = () => {
    w.ui.share = "system";
  };
  const openPopup = () => {
    sx.menu = false;
    sx.popup = true;
  };
</script>

{#if d.idiom === "mac"}
  <SafariMac {overlays} />
{:else}
<div class="safari" class:top={d.sizeClass === "regular"}>
  {#if d.sizeClass === "regular"}
    <div class="toolbar">
      {#if d.idiom === "mac"}<span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
      <Button variant="plain" iconOnly icon="chevron.left" label="Back" disabled />
      <Button variant="plain" iconOnly icon="chevron.right" label="Forward" disabled />
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div class="addr" draggable="true" tabindex="0" role="group" aria-label="Address: drag the link into another app" ondragstart={() => (w.ui.dragging = true)} onkeydown={(e) => e.key === "Enter" && (w.ui.dragging = true)}><Icon name="lock" size="0.8em" /> {host}</div>
      <SxIcon onclick={() => (sx.popup ? (sx.popup = false) : openPopup())} />
      <Button variant="plain" iconOnly icon="square.and.arrow.up" label="Share" onclick={share} />
      <Button variant="plain" iconOnly icon="plus" label="New tab" />
    </div>
    <div class="content"><WebPage targetId={w.ui.hostTarget} /></div>
    {#if sx.popup}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="away" onclick={() => (sx.popup = false)}></div>
      <div class="pop"><SafariPopup /></div>
    {/if}
    {#if sx.context}
      <div class="ctxmenu" role="menu" aria-label="Page">
        <span class="mi">Open Link in New Tab</span>
        <span class="mi">Copy Link</span>
        <hr />
        <button class="mi hot" role="menuitem" onclick={() => { sx.context = false; w.act("like", w.ui.hostTarget); }}>Like on the Fediverse</button>
        <button class="mi hot" role="menuitem" onclick={() => { sx.context = false; w.act("repost", w.ui.hostTarget); }}>Repost on the Fediverse</button>
        <button class="mi hot" role="menuitem" onclick={() => (sx.context = false)}>Copy Fediverse link</button>
      </div>
    {/if}
    {#if w.ui.toast && !sx.popup && d.idiom === "mac"}
      <Toast text={w.ui.toast.text} tone={w.ui.toast.tone} actionLabel={w.ui.toast.undo ? "Undo" : ""} onaction={() => w.undo()} bottom="1.5em" />
    {/if}
  {:else}
    <div class="content"><WebPage targetId={w.ui.hostTarget} /></div>
    <div class="bottom">
      <div class="url">
        <button class="aa" aria-label="Page menu" aria-expanded={sx.menu} onclick={() => (sx.menu = !sx.menu)}>aA{#if st.badge && w.sxDetect}<span class="dot"></span>{/if}</button>
        <span class="h"><Icon name="lock" size="0.75em" /> {host}</span>
        <Icon name="arrow.clockwise" size="0.95em" />
      </div>
      <div class="tools">
        <Button variant="plain" iconOnly icon="chevron.left" label="Back" tone="label" />
        <Button variant="plain" iconOnly icon="chevron.right" label="Forward" tone="label" />
        <Button variant="plain" iconOnly icon="square.and.arrow.up" label="Share" onclick={share} />
        <Button variant="plain" iconOnly icon="safari" label="Bookmarks" tone="label" />
        <Button variant="plain" iconOnly icon="sidebar" label="Tabs" tone="label" />
      </div>
    </div>
    {#if sx.menu}
      <div class="pagemenu" role="menu" aria-label="Page menu">
        <span class="pm">Show Reader</span>
        <span class="pm">Website Settings</span>
        <span class="pm head">Extensions</span>
        <button class="pm hot" role="menuitem" onclick={openPopup}>
          <span class="mark"><Mark size="1.2em" /></span> FediTap{#if st.badge && w.sxDetect}<span class="pill">{st.badge}</span>{/if}
        </button>
      </div>
    {/if}
    {#if sx.popup}
      <Sheet detent="medium" label="FediTap" onclose={() => (sx.popup = false)}>
        <NavigationBar sheet title="FediTap">
          {#snippet trailing()}<Button variant="glass" tone="label" onclick={() => (sx.popup = false)}>Done</Button>{/snippet}
        </NavigationBar>
        <div class="sheetbody"><SafariPopup /></div>
      </Sheet>
    {/if}
  {/if}
</div>
{/if}

<style>
  .safari {
    position: absolute;
    inset: 0;
    background: var(--web-bg);
    display: flex;
    flex-direction: column;
  }
  .content {
    flex: 1;
    min-height: 0;
    padding-top: var(--safe-top, 0px);
    overflow: hidden;
  }
  .top .content {
    padding-top: 0;
  }
  .bottom {
    position: absolute;
    left: 0.7em;
    right: 0.7em;
    bottom: calc(var(--safe-bottom, 0px) - 0.7em);
    padding: 0.4em 0.5em 0.2em;
    border-radius: 2em;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
    z-index: 10;
  }
  .url {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.35em 0.9em;
    font-size: 0.9em;
  }
  .aa {
    position: relative;
    border: 0;
    background: none;
    font-size: 0.85em;
    color: var(--label2);
    padding: 0.3em 0.4em;
  }
  .dot {
    position: absolute;
    top: 0.1em;
    right: 0;
    width: 0.5em;
    height: 0.5em;
    border-radius: 50%;
    background: var(--tint);
  }
  .h {
    display: inline-flex;
    align-items: center;
    gap: 0.3em;
  }
  .tools {
    display: flex;
    justify-content: space-around;
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.4em;
    padding: calc(var(--safe-top, 0px) + 0.5em) 0.8em 0.5em;
    background: var(--glass-strong);
    border-bottom: 0.5px solid var(--sep);
    z-index: 10;
  }
  .addr {
    flex: 1;
    max-width: 30em;
    margin: 0 auto;
    padding: 0.4em 1em;
    text-align: center;
    border-radius: var(--control-radius);
    background: var(--fill2);
    font-size: 0.95em;
  }
  .lights {
    display: flex;
    gap: 0.5em;
    margin-right: 0.8em;
  }
  .lights i {
    width: 0.9em;
    height: 0.9em;
    border-radius: 50%;
    background: #ff5f57;
  }
  .lights i:nth-child(2) {
    background: #febc2e;
  }
  .lights i:nth-child(3) {
    background: #28c840;
  }
  .away {
    position: absolute;
    inset: 0;
    z-index: 30;
  }
  .pop {
    position: absolute;
    z-index: 35;
    top: 3.4em;
    right: 3.4em;
    width: 22em;
    border-radius: 0.9em;
    overflow: hidden;
    box-shadow: 0 14px 44px rgba(0, 0, 0, 0.35), 0 0 0 0.5px var(--sep);
  }
  .ctxmenu,
  .pagemenu {
    position: absolute;
    z-index: 36;
    display: flex;
    flex-direction: column;
    padding: 0.3em;
    border-radius: 0.7em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px var(--glass-edge);
  }
  .ctxmenu {
    left: 12em;
    top: 12em;
    width: 15em;
  }
  .pagemenu {
    left: 0.9em;
    bottom: calc(var(--safe-bottom, 0px) + 5.4em);
    width: 15em;
    border-radius: 1.3em;
  }
  .mi,
  .pm {
    padding: 0.3em 0.8em;
    border: 0;
    background: none;
    text-align: left;
    font: inherit;
    border-radius: 0.35em;
    color: var(--label);
  }
  .pm {
    padding: 0.65em 0.9em;
    display: flex;
    align-items: center;
    gap: 0.5em;
  }
  .pm.head {
    color: var(--label2);
    font-size: 0.8em;
    padding-bottom: 0.1em;
  }
  .mi.hot:hover,
  .mi.hot:focus-visible {
    background: var(--tint);
    color: #fff;
  }
  .pm.hot {
    font-weight: 600;
  }
  .pill {
    margin-left: auto;
    background: var(--tint);
    color: #fff;
    border-radius: 1em;
    font-size: 0.75em;
    padding: 0 0.5em;
  }
  .mark {
    color: var(--tint);
    font-weight: 700;
  }
  hr {
    border: 0;
    border-top: 0.5px solid var(--sep);
    margin: 0.25em 0;
  }
  .sheetbody {
    overflow: auto;
    flex: 1;
  }
</style>
