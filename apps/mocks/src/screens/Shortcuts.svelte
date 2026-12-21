<script>
  // iPad: the keyboard shortcut overlay shown while ⌘ is held (UIKeyCommand discoverability). SwiftUI: the app's
  // `.commands` and `.keyboardShortcut` modifiers fill it in; nothing is drawn by the app itself.
  import { useWorld } from "../devices/context.js";

  const w = useWorld();
  const groups = [
    { h: "FediTap", rows: [["New Post", "⌘N"], ["Open Link…", "⌘O"], ["Post", "⌘↩"], ["Close", "⎋"]] },
    { h: "Accounts", rows: [["Switch to the first account", "⌘1"], ["Switch to the second account", "⌘2"]] },
    { h: "View", rows: [["Show or Hide Sidebar", "⌃⌘S"]] },
  ];
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={() => (w.ui.shortcuts = false)}>
  <div class="hud" role="dialog" aria-label="Keyboard shortcuts">
    {#each groups as g}
      <section>
        <h3>{g.h}</h3>
        {#each g.rows as [n, k]}<div class="r"><span>{n}</span><kbd>{k}</kbd></div>{/each}
      </section>
    {/each}
  </div>
</div>

<style>
  .scrim {
    position: absolute;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.18);
  }
  .hud {
    width: 22em;
    padding: 1em 1.2em;
    border-radius: 1.4em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35), inset 0 0 0 0.5px var(--glass-edge);
    display: flex;
    flex-direction: column;
    gap: 0.8em;
  }
  h3 {
    margin: 0 0 0.3em;
    font-size: 0.8em;
    color: var(--label2);
    font-weight: 600;
  }
  .r {
    display: flex;
    justify-content: space-between;
    padding: 0.25em 0;
    border-top: 0.5px solid var(--sep);
  }
  kbd {
    font: inherit;
    color: var(--label2);
    letter-spacing: 0.06em;
  }
</style>
