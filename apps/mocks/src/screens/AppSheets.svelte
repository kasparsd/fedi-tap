<script>
  // What the app presents over its content: the sheets (Add an Account, New Post / Reply / Write a Post, Drafts). There is
  // no toast. On the Mac they attach to the window that owns them: `which="settings"` is the Settings window's (Add an
  // Account), `which="main"` the main window's.
  // SwiftUI: .sheet(item:) modifiers on the root view of each scene.
  import { useWorld } from "../devices/context.js";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Composer from "./Composer.svelte";
  import Connect from "./Connect.svelte";

  /** @type {{ which?: 'all'|'main'|'settings' }} */
  let { which = "all" } = $props();
  const w = useWorld();
  const sheet = $derived(w.ui.app.sheet);
  const mine = $derived(
    which === "all" ? sheet : which === "settings" ? (sheet === "connect" ? sheet : null) : sheet === "connect" ? null : sheet,
  );
</script>

{#if mine === "connect"}
  <Sheet detent="large" label="Add an Account" onclose={() => (w.ui.app.sheet = null)}>
    <Connect chrome="sheet" title="Add an Account" onclose={() => (w.ui.app.sheet = null)} />
  </Sheet>
{:else if mine === "compose"}
  <Sheet detent="large" label="New Post" onclose={() => w.cancelCompose(w.appDraft, () => (w.ui.app.sheet = null))}>
    <Composer draft={w.appDraft} where="app" oncancel={() => (w.ui.app.sheet = null)} />
  </Sheet>
{:else if mine === "drafts"}
  <Sheet detent="medium" grabber label="Drafts" onclose={() => (w.ui.app.sheet = null)}>
    <NavigationBar sheet title="Drafts" onclose={() => (w.ui.app.sheet = null)} />
    <List label="Drafts">
      <Section footer="Drafts stay on this device. Handoff opens one on your other devices.">
        {#each w.drafts as dr}
          <Row title={dr.text || "Post with images"} subtitle={dr.updated} chevron onclick={() => w.openDraft(dr.id)} />
        {/each}
        {#if !w.drafts.length}<Row title="No Drafts" />{/if}
      </Section>
    </List>
  </Sheet>
{/if}
