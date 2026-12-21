<script>
  // The FediTap app. Compact width: a floating Liquid Glass tab bar (Open, Post, Accounts, Settings).
  // Regular width (iPad): a NavigationSplitView with a sidebar (Open a link, Post, Recent; Accounts and Settings) and
  // the content beside it; ⌘N starts a post. The Mac draws its own windows (MacApp): a sidebar window plus a
  // Settings window (⌘,), which is why Accounts and Settings are not in its sidebar.
  // SwiftUI: TabView(selection:) { Tab … } with .tabViewStyle(.sidebarAdaptable), so one declaration yields the
  // tab bar on iPhone and the sidebar on iPad; `.keyboardShortcut("n")` on the New Post command.
  import { useDevice, useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Icon from "../kit/Icon.svelte";
  import Sidebar from "../kit/Sidebar.svelte";
  import TabBar from "../kit/TabBar.svelte";
  import Accounts from "./Accounts.svelte";
  import AppSheets from "./AppSheets.svelte";
  import Composer from "./Composer.svelte";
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
    { id: "post", label: "Post", icon: "square.and.pencil" },
    { id: "accounts", label: "Accounts", icon: "person.crop.circle" },
    { id: "settings", label: "Settings", icon: "gearshape" },
  ];
  const sections = [
    {
      items: [
        { id: "open", label: "Open a link", icon: "link" },
        { id: "post", label: "Post", icon: "square.and.pencil", shortcut: "⌘N" },
        { id: "recent", label: "Recent", icon: "clock" },
      ],
    },
    {
      header: "FediTap",
      items: [
        { id: "accounts", label: "Accounts", icon: "person.crop.circle" },
        { id: "settings", label: "Settings", icon: "gearshape" },
      ],
    },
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
      select("post");
    }
  };
</script>

<svelte:window onkeydown={key} />

{#if d.idiom === "mac"}
  <MacApp {overlays} />
{:else}
  <div class="app" class:split={d.sizeClass === "regular"}>
    {#if d.sizeClass === "regular"}
      <Sidebar {sections} value={tab} onselect={select}>
        {#snippet footer()}
          {#if w.active}
            <button class="me" onclick={() => select("accounts")}>
              <Avatar name={w.active.name} hue={w.active.hue} size="2.1em" />
              <span><strong>{w.active.name}</strong><small>{w.full(w.active)}</small></span>
            </button>
          {/if}
        {/snippet}
      </Sidebar>
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="detail" ondragover={(e) => e.preventDefault()} ondrop={() => w.dropLink(w.ui.hostTarget)}>
      {#if w.ui.dragging}
        <button class="drop" onclick={() => w.dropLink(w.ui.hostTarget)}>
          <span class="chip"><Icon name="link" /> {w.target(w.ui.hostTarget)?.url.replace("https://", "")}</span>
          Drop to add the link to a new post
        </button>
      {/if}
      {#if tab === "open"}<OpenTab />
      {:else if tab === "post"}<Composer draft={w.appDraft} where="app" chrome="tab" />
      {:else if tab === "recent"}<Recent />
      {:else if tab === "accounts"}<Accounts />
      {:else}<Settings />{/if}
    </div>
    {#if d.sizeClass === "compact"}
      <TabBar {items} value={tab === "recent" ? "open" : tab} onselect={select} />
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
  .me {
    display: flex;
    align-items: center;
    gap: 0.6em;
    width: 100%;
    padding: 0.4em 0.5em;
    border: 0;
    border-radius: 1.2em;
    background: transparent;
    text-align: left;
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
    font-size: 0.8em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
