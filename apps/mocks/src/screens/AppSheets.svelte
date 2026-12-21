<script>
  // What the app presents over its content: the status toast, and the sheets (Add an account, Reply / Write a post,
  // Drafts). On the Mac they attach to the window that owns them: `which="settings"` is the Settings window's
  // (Add an account), `which="main"` the main window's.
  // SwiftUI: .sheet(item:) modifiers on the root view of each scene.
  import { useDevice, useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Toast from "../kit/Toast.svelte";
  import Composer from "./Composer.svelte";
  import Connect from "./Connect.svelte";

  /** @type {{ which?: 'all'|'main'|'settings' }} */
  let { which = "all" } = $props();
  const w = useWorld();
  const d = useDevice();
  const sheet = $derived(w.ui.app.sheet);
  const mine = $derived(
    which === "all" ? sheet : which === "settings" ? (sheet === "connect" ? sheet : null) : sheet === "connect" ? null : sheet,
  );
</script>

{#if w.ui.toast && !sheet && which !== "settings"}
  <Toast
    text={w.ui.busy === "undo" ? "Undoing…" : w.ui.toast.text}
    tone={w.ui.toast.tone}
    busy={w.ui.busy === "undo"}
    actionLabel={w.ui.toast.undo ? "Undo" : ""}
    onaction={() => w.undo()}
    bottom={d.sizeClass === "compact" ? "calc(var(--safe-bottom, 0px) + 4.8em)" : "1.5em"}
  />
{/if}

{#if mine === "connect"}
  <Sheet detent="large" label="Add an account" onclose={() => (w.ui.app.sheet = null)}>
    <Connect chrome="sheet" title="Add an account" onclose={() => (w.ui.app.sheet = null)} />
  </Sheet>
{:else if mine === "compose"}
  <Sheet detent="large" label="Reply" onclose={() => (w.ui.app.sheet = null)}>
    <Composer draft={w.appDraft} where="app" chrome="sheet" oncancel={() => (w.ui.app.sheet = null)} />
  </Sheet>
{:else if mine === "drafts"}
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
