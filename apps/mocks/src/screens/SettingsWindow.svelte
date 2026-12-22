<script>
  // The Mac's Settings window (⌘,): a toolbar of panes (Accounts, General, Safari, About) over one pane's form. It
  // replaces the iOS-style Settings list; minimize and zoom are dimmed (a Settings window can't do either). Sheets such as Add an account attach to this window, and the sign-in session
  // opens over it.
  // SwiftUI: Settings { TabView { AccountsPane().tabItem { Label("Accounts", systemImage: "person.crop.circle") } … } },
  // `.formStyle(.grouped)` for the panes; the window sizes itself to the pane.
  import { useWorld } from "../devices/context.js";
  import Icon from "../kit/Icon.svelte";
  import Window from "../kit/Window.svelte";
  import Accounts from "./Accounts.svelte";
  import AppSheets from "./AppSheets.svelte";
  import Settings from "./Settings.svelte";

  /** @type {{ overlays?: import('svelte').Snippet }} */
  let { overlays } = $props();
  const w = useWorld();
  const panes = [
    { id: "accounts", label: "Accounts", icon: "person.crop.circle" },
    { id: "general", label: "General", icon: "gearshape" },
    { id: "safari", label: "Safari", icon: "safari" },
    { id: "about", label: "About", icon: "info.circle" },
  ];
  const pane = $derived(
    w.ui.app.route === "accounts" || w.ui.app.route === "account" ? "accounts" : w.ui.app.route === "about" ? "about" : w.ui.app.route === "safari" ? "safari" : "general",
  );
  const label = $derived(panes.find((p) => p.id === pane)?.label ?? "Settings");
</script>

<Window title={label} label="Settings" x={290} y={78} width={700} height={500} z={5} closeOnly>
  {#snippet toolbar()}
    <div class="tabs" role="tablist" aria-label="Settings panes">
      {#each panes as p}
        <button class="tab" class:on={p.id === pane} role="tab" aria-selected={p.id === pane} onclick={() => w.macSettings(/** @type {any} */ (p.id))}>
          <Icon name={p.icon} size="1.5em" />
          <span>{p.label}</span>
        </button>
      {/each}
    </div>
  {/snippet}
  <div class="pane">
    {#if pane === "accounts"}<Accounts pane />{:else}<Settings pane={/** @type {any} */ (pane)} />{/if}
  </div>
  <AppSheets which="settings" />
  {@render overlays?.()}
</Window>

<style>
  .tabs {
    flex: 1;
    display: flex;
    justify-content: center;
    gap: 0.3em;
    padding-left: 5em;
    padding-right: 5em;
  }
  .tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.15em;
    min-width: 5.2em;
    padding: 0.3em 0.7em;
    border: 0;
    border-radius: 0.7em;
    background: transparent;
    font-size: 0.92em;
    color: var(--label2);
  }
  .tab :global(svg) {
    color: var(--label2);
  }
  .tab:hover {
    background: var(--hover);
  }
  .tab.on {
    background: var(--fill);
    color: var(--tint);
  }
  .tab.on :global(svg) {
    color: var(--tint);
  }
  .pane {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-grouped);
  }
  .pane > :global(*) {
    flex: 1;
    min-height: 0;
  }
</style>
