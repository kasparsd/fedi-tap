<script>
  // FediTap on the Mac: one main window (a sidebar source list plus the content, unified toolbar) and the Settings
  // window (⌘,) in front of it when Accounts or Settings is the destination. Accounts and Settings are therefore not
  // in the sidebar; they are panes of Settings, as in every Mac app.
  // SwiftUI: WindowGroup { NavigationSplitView { List(selection:) … } detail: { … } } and Settings { TabView { … } }.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Sidebar from "../kit/Sidebar.svelte";
  import Window from "../kit/Window.svelte";
  import AppSheets from "./AppSheets.svelte";
  import Composer from "./Composer.svelte";
  import OpenTab from "./OpenTab.svelte";
  import Onboarding from "./Onboarding.svelte";
  import Recent from "./Recent.svelte";
  import SettingsWindow from "./SettingsWindow.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const tab = $derived(w.ui.app.tab);
  const settings = $derived(tab === "accounts" || tab === "settings");
  const main = $derived(settings ? w.ui.app.main : tab);
  const sections = [
    {
      header: "FediTap",
      items: [
        { id: "open", label: "Open a Link", icon: "link", shortcut: "⌘O" },
        { id: "post", label: "Post", icon: "square.and.pencil", shortcut: "⌘N" },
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
      <Sidebar {sections} value={main} onselect={select}>
        {#snippet footer()}
          {#if w.active}
            <button class="me" onclick={() => w.macSettings("accounts")}>
              <Avatar name={w.active.name} hue={w.active.hue} size="2em" />
              <span><strong>{w.active.name}</strong><small>{w.full(w.active)}</small></span>
            </button>
          {/if}
        {/snippet}
      </Sidebar>
    {/snippet}
    <div class="detail">
      {#if main === "post"}<Composer draft={w.appDraft} where="app" chrome="tab" />
      {:else if main === "recent"}<Recent />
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
  .me {
    display: flex;
    align-items: center;
    gap: 0.6em;
    width: 100%;
    padding: 0.4em 0.5em;
    border: 0;
    border-radius: 0.5em;
    background: transparent;
    text-align: left;
    font: inherit;
  }
  .me:hover {
    background: var(--hover);
  }
  .me span {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }
  .me small {
    color: var(--label2);
    font-size: 0.85em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
