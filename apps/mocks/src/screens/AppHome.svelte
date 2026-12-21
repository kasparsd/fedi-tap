<script>
  // The FediTap app. Compact width: a floating Liquid Glass tab bar (Open, Post, Accounts, Settings).
  // Regular width: the same four destinations in a sidebar. Content is the same screens either way.
  // SwiftUI: TabView(selection:) { Tab … } with .tabViewStyle(.sidebarAdaptable), so one declaration
  // yields the tab bar on iPhone and the sidebar on iPad and Mac.
  import { useDevice, useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import List from "../kit/List.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Sidebar from "../kit/Sidebar.svelte";
  import TabBar from "../kit/TabBar.svelte";
  import Toast from "../kit/Toast.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Accounts from "./Accounts.svelte";
  import Composer from "./Composer.svelte";
  import Connect from "./Connect.svelte";
  import OpenTab from "./OpenTab.svelte";
  import Settings from "./Settings.svelte";

  const w = useWorld();
  const d = useDevice();
  const items = [
    { id: "open", label: "Open", icon: "link" },
    { id: "post", label: "Post", icon: "square.and.pencil" },
    { id: "accounts", label: "Accounts", icon: "person.crop.circle" },
    { id: "settings", label: "Settings", icon: "gearshape" },
  ];
  const tab = $derived(w.ui.app.tab);
  const sheet = $derived(w.ui.app.sheet);
</script>

<div class="app" class:split={d.sizeClass === "regular"}>
  {#if d.sizeClass === "regular"}
    <Sidebar {items} value={tab} onselect={(id) => { w.ui.app.tab = /** @type {any} */ (id); w.ui.app.route = null; }} />
  {/if}
  <div class="detail">
    {#if tab === "open"}<OpenTab />
    {:else if tab === "post"}<Composer draft={w.appDraft} where="app" chrome="tab" />
    {:else if tab === "accounts"}<Accounts />
    {:else}<Settings />{/if}
  </div>
  {#if d.sizeClass === "compact"}
    <TabBar {items} value={tab} onselect={(id) => { w.ui.app.tab = /** @type {any} */ (id); w.ui.app.route = null; }} />
  {/if}

  {#if w.ui.toast && !sheet}
    <Toast
      text={w.ui.busy === "undo" ? "Undoing…" : w.ui.toast.text}
      tone={w.ui.toast.tone}
      busy={w.ui.busy === "undo"}
      actionLabel={w.ui.toast.undo ? "Undo" : ""}
      onaction={() => w.undo()}
      bottom={d.sizeClass === "compact" ? "calc(var(--safe-bottom, 0px) + 4.8em)" : "1.5em"}
    />
  {/if}

  {#if sheet === "connect"}
    <Sheet detent="large" label="Add an account" onclose={() => (w.ui.app.sheet = null)}>
      <Connect chrome="sheet" title="Add an account" onclose={() => (w.ui.app.sheet = null)} />
    </Sheet>
  {:else if sheet === "compose"}
    <Sheet detent="large" label="Reply" onclose={() => (w.ui.app.sheet = null)}>
      <Composer draft={w.appDraft} where="app" chrome="sheet" oncancel={() => (w.ui.app.sheet = null)} />
    </Sheet>
  {:else if sheet === "drafts"}
    <Sheet detent="medium" label="Drafts" onclose={() => (w.ui.app.sheet = null)}>
      <NavigationBar sheet title="Drafts">
        {#snippet trailing()}<Button variant="glass" tone="label" onclick={() => (w.ui.app.sheet = null)}>Done</Button>{/snippet}
      </NavigationBar>
      <List label="Drafts">
        <Section footer="Drafts stay on this device. Handoff opens one on your other devices.">
          {#each w.drafts as dr}
            <Row title={dr.text || "Post with images"} subtitle={dr.updated} chevron onclick={() => w.openDraft(dr.id)} />
          {/each}
          {#if !w.drafts.length}<Row title="No drafts" />{/if}
        </Section>
      </List>
    </Sheet>
  {/if}
</div>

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
  .split .detail {
    padding-top: 0;
  }
</style>
