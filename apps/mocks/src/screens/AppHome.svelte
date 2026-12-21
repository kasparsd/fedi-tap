<script>
  // The FediTap app. Compact width: a floating Liquid Glass tab bar (Open, Recent, Settings). Regular width (iPad): a
  // NavigationSplitView with a sidebar (Open a Link, Recent, then Settings last) and the content beside it. Compose is not a
  // tab: New Post is a toolbar button (and ⌘N) that presents the composer as a sheet. Accounts live inside Settings. The Mac draws
  // its own windows (MacApp): a sidebar window plus the Settings window (⌘,).
  // SwiftUI: TabView(selection:) { Tab("Open", systemImage: "link") … } with .tabViewStyle(.sidebarAdaptable), so one
  // declaration yields the tab bar on iPhone and the sidebar on iPad; `.keyboardShortcut("n")` on the New Post button.
  import { useDevice, useWorld } from "../devices/context.js";
  import Icon from "../kit/Icon.svelte";
  import Sidebar from "../kit/Sidebar.svelte";
  import TabBar from "../kit/TabBar.svelte";
  import AppSheets from "./AppSheets.svelte";
  import MacApp from "./MacApp.svelte";
  import OpenTab from "./OpenTab.svelte";
  import Recent from "./Recent.svelte";
  import Settings from "./Settings.svelte";
  import Shortcuts from "./Shortcuts.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const d = useDevice();
  const items = [
    { id: "open", label: "Open", icon: "link" },
    { id: "recent", label: "Recent", icon: "clock" },
    { id: "settings", label: "Settings", icon: "gearshape" },
  ];
  const sections = [
    {
      items: [
        { id: "open", label: "Open a Link", icon: "link" },
        { id: "recent", label: "Recent", icon: "clock" },
      ],
    },
    { items: [{ id: "settings", label: "Settings", icon: "gearshape" }] },
  ];
  const tab = $derived(w.ui.app.tab);
  /** @param {string} id */
  const select = (id) => {
    w.ui.app.tab = /** @type {any} */ (id);
    w.ui.app.route = null;
  };
  /** @param {KeyboardEvent} e */
  const key = (e) => {
    if (d.sizeClass !== "regular" || w.ui.host !== "feditap" || !e.metaKey) return;
    if (e.key === "n") {
      e.preventDefault();
      w.newPost();
    }
  };
</script>

<svelte:window onkeydown={key} />

{#if d.idiom === "mac"}
  <MacApp {overlays} />
{:else}
  <div class="app" class:split={d.sizeClass === "regular"}>
    {#if d.sizeClass === "regular"}
      <Sidebar {sections} value={tab} onselect={select} />
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="detail" ondragover={(e) => e.preventDefault()} ondrop={() => w.dropLink(w.ui.hostTarget)}>
      {#if w.ui.dragging}
        <button class="drop" onclick={() => w.dropLink(w.ui.hostTarget)}>
          <span class="chip"><Icon name="link" /> {w.target(w.ui.hostTarget)?.url.replace("https://", "")}</span>
          Drop to Add the Link to a New Post
        </button>
      {/if}
      {#if tab === "open"}<OpenTab />
      {:else if tab === "recent"}<Recent />
      {:else}<Settings />{/if}
    </div>
    {#if d.sizeClass === "compact"}
      <TabBar {items} value={tab} onselect={select} />
    {/if}
    <AppSheets />
    {#if w.ui.shortcuts}<Shortcuts />{/if}
  </div>
{/if}

<style>
  .app {
    position: absolute;
    inset: 0;
    display: flex;
    background: var(--bg-grouped);
    overflow: hidden;
  }
  .detail {
    flex: 1;
    min-width: 0;
    position: relative;
  }
  .drop {
    position: absolute;
    inset: 0.6em;
    z-index: 30;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding-top: 9em;
    gap: 0.8em;
    border: 0.2em dashed var(--tint);
    border-radius: 1.6em;
    background: color-mix(in srgb, var(--tint) 9%, transparent);
    color: var(--tint);
    font: inherit;
    font-weight: 600;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.4em 0.9em;
    border-radius: 2em;
    background: var(--cell);
    color: var(--label);
    box-shadow: var(--glass-shadow);
    font-weight: 400;
  }
</style>
