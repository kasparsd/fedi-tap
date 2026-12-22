<script>
  // New Post in a toolbar: compose is an action, not a tab (HIG Tab bars: "not to provide actions"), as Mail's New
  // Message sits in the Inbox toolbar. Also ⌘N, the Control Center control and the Shortcuts action.
  // SwiftUI: ToolbarItem(placement: .primaryAction) { Button("New Post", systemImage: "square.and.pencil") { … } }
  // with .keyboardShortcut("n"); the Drafts button is shown only when there are drafts.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";

  const w = useWorld();
</script>

{#if w.drafts.length}<Button variant="glass" tone="label" iconOnly icon="tray" label="Drafts" onclick={() => (w.ui.app.sheet = "drafts")} />{/if}
<Button variant="glass" tone="label" iconOnly icon="square.and.pencil" label="New Post" title="New Post (⌘N)" onclick={() => w.newPost()} />
