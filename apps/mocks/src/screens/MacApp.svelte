<script>
  // FediTap on the Mac: one main window (a sidebar source list plus the content, unified toolbar; New Post is a toolbar
  // button and ⌘N) and the Settings window (⌘,) in front of it. Accounts and Settings are therefore not in the sidebar;
  // they are panes of Settings, as in every Mac app. The sidebar has no app-name header and no account footer.
  // SwiftUI: WindowGroup { NavigationSplitView { List(selection:) … } detail: { … } } and Settings { TabView { … } }.
  import { useWorld } from "../devices/context.js";
  import Sidebar from "../kit/Sidebar.svelte";
  import Window from "../kit/Window.svelte";
  import AppSheets from "./AppSheets.svelte";
  import OpenTab from "./OpenTab.svelte";
  import Onboarding from "./Onboarding.svelte";
  import Recent from "./Recent.svelte";
  import SettingsWindow from "./SettingsWindow.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const tab = $derived(w.ui.app.tab);
  const settings = $derived(tab === "settings");
  const main = $derived(settings ? w.ui.app.main : tab);
  const sections = [
    {
      items: [
        { id: "open", label: "Open a Link", icon: "link", shortcut: "⌘O" },
        { id: "recent", label: "Recent", icon: "clock" },
      ],
    },
  ];
  /** @param {string} id */
  const select = (id) => {
    w.ui.app.tab = /** @type {any} */ (id);
    w.ui.app.main = /** @type {any} */ (id);
    w.ui.app.route = null;
  };
</script>

{#if w.ui.app.onboarding}
  <Window title="Welcome to FediTap" active={!settings}>
    {#snippet toolbar()}<strong class="wt">FediTap</strong>{/snippet}
    <Onboarding />
    {@render overlays?.()}
  </Window>
{:else}
  <Window title="FediTap" active={!settings}>
    {#snippet sidebar()}
      <Sidebar {sections} value={main} onselect={select} />
    {/snippet}
    <div class="detail">
      {#if main === "recent"}<Recent />
      {:else}<OpenTab />{/if}
    </div>
    <AppSheets which="main" />
    {#if !settings}{@render overlays?.()}{/if}
  </Window>
  {#if settings}<SettingsWindow {overlays} />{/if}
{/if}

<style>
  .wt {
    flex: 1;
    text-align: center;
    padding-right: 5em;
  }
  .detail {
    position: absolute;
    inset: 0;
    background: var(--bg-grouped);
  }
</style>
