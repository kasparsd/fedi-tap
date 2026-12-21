<script>
  // Safari on the Mac: a window with a glass toolbar (sidebar, back and forward, address field, the FediTap extension
  // button (1.1), Share, new tab and tab overview) over the page. Context only: the real app never draws this, but
  // the Share menu, the Share extension's popover, the extension popup and the page context menu all attach here.
  // SwiftUI note: none. Safari Web Extension: `action` popup, `contextMenus`; Share: `NSSharingServicePicker`.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import MenuPanel from "../kit/MenuPanel.svelte";
  import Toast from "../kit/Toast.svelte";
  import Window from "../kit/Window.svelte";
  import SafariPopup from "./SafariPopup.svelte";
  import SxIcon from "./SxIcon.svelte";
  import WebPage from "./WebPage.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const t = $derived(w.target(w.ui.hostTarget));
  const host = $derived(t?.url.replace("https://", "").split("/")[0] ?? "");
  const sx = $derived(w.ui.sx);
  const ctxItems = $derived(
    /** @type {import('../kit/MenuPanel.svelte').MenuItem[]} */ ([
      { label: "Open Link in New Tab" },
      { label: "Copy Link" },
      { divider: true },
      { label: "Like on the Fediverse", icon: "heart", onselect: () => { sx.context = false; w.act("like", w.ui.hostTarget); } },
      { label: "Repost on the Fediverse", icon: "repeat", onselect: () => { sx.context = false; w.act("repost", w.ui.hostTarget); } },
      { label: "Copy Fediverse link", icon: "link", onselect: () => (sx.context = false) },
      { divider: true },
      { label: "Inspect Element" },
    ]),
  );
</script>

<Window title="{host} — Safari" active>
  {#snippet toolbar()}
    <Button variant="glass" iconOnly icon="sidebar" label="Show Sidebar" tone="label" />
    <span class="grp">
      <Button variant="glass" iconOnly icon="chevron.left" label="Back" tone="label" disabled />
      <Button variant="glass" iconOnly icon="chevron.right" label="Forward" tone="label" disabled />
    </span>
    <div class="addr"><Icon name="lock" size="0.8em" /> {host}</div>
    <span class="grp">
      <SxIcon onclick={() => (sx.popup ? (sx.popup = false) : ((sx.menu = false), (sx.popup = true)))} />
      <Button variant="glass" iconOnly icon="square.and.arrow.up" label="Share" tone="label" onclick={() => (w.ui.share = w.ui.share ? null : "system")} />
    </span>
    <Button variant="glass" iconOnly icon="plus" label="New Tab" tone="label" />
    <Button variant="glass" iconOnly icon="sidebar" label="Show Tab Overview" tone="label" />
  {/snippet}

  <div class="page"><WebPage targetId={w.ui.hostTarget} /></div>

  {#if sx.popup}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="away" onclick={() => (sx.popup = false)}></div>
    <div class="pop"><SafariPopup /></div>
    <div class="arrow" aria-hidden="true"></div>
  {/if}
  {#if sx.context}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="away" onclick={() => (sx.context = false)}></div>
    <div class="ctx"><MenuPanel items={ctxItems} inline align="start" label="Page" onclose={() => (sx.context = false)} /></div>
  {/if}
  {#if w.ui.toast && !sx.popup && !w.ui.share}
    <Toast text={w.ui.toast.text} tone={w.ui.toast.tone} actionLabel={w.ui.toast.undo ? "Undo" : ""} onaction={() => w.undo()} bottom="1.5em" />
  {/if}
  {@render overlays?.()}
</Window>

<style>
  .grp {
    display: inline-flex;
    gap: 0.3em;
    align-items: center;
  }
  .addr {
    flex: 1;
    max-width: 34em;
    margin: 0 auto;
    padding: 0.45em 1em;
    text-align: center;
    border-radius: 2em;
    background: var(--fill2);
    box-shadow: inset 0 0 0 0.5px var(--sep);
    display: flex;
    gap: 0.4em;
    align-items: center;
    justify-content: center;
  }
  .page {
    position: absolute;
    inset: 0;
    background: var(--web-bg);
  }
  .away {
    position: absolute;
    inset: 0;
    z-index: 30;
  }
  .pop {
    position: absolute;
    z-index: 35;
    top: 0.7em;
    right: 5.4em;
    width: 23em;
    border-radius: 0.9em;
    overflow: hidden;
    box-shadow: 0 14px 44px rgba(0, 0, 0, 0.35), 0 0 0 0.5px var(--sep);
  }
  .arrow {
    position: absolute;
    z-index: 36;
    top: 0.25em;
    right: 9.3em;
    width: 0.9em;
    height: 0.9em;
    background: var(--cell);
    transform: rotate(45deg);
    pointer-events: none;
  }
  .ctx {
    position: absolute;
    z-index: 36;
    left: 14em;
    top: 10em;
    width: 16em;
    padding: 0.3em;
    border-radius: 0.7em;
    background: var(--menu);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px var(--glass-edge);
  }
  .ctx :global(.panel) {
    padding: 0;
    background: none;
    box-shadow: none;
    backdrop-filter: none;
  }
</style>
