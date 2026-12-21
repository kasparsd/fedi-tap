<script>
  // The account menu: the current account's avatar in the toolbar; it opens a menu with one checkmark item per
  // connected account. Shown only with more than one account. It replaces the "Acting as" avatar strip.
  // SwiftUI: ToolbarItem(placement: .topBarTrailing) { Menu { Picker("Account", selection: $current) { ForEach(accounts) {
  // Label($0.handle, systemImage: …).tag($0.id) } } } label: { AvatarView(current) } } (or .toolbarTitleMenu).
  // VoiceOver reads name and handle; a revoked account carries a "Session ended" badge.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Menu from "../kit/Menu.svelte";

  const w = useWorld();
</script>

{#if w.here.length > 1 && w.active}
  <Menu
    label="Account"
    bind:open={w.ui.accountMenu}
    items={w.here.map((a) => ({ label: w.full(a), subtitle: w.ended.includes(a.id) ? "Session ended" : a.name, checked: a.id === w.active?.id, onselect: () => w.switchAccount(a.id) }))}
  >
    {#snippet trigger({ toggle, open })}
      <button class="av" aria-haspopup="menu" aria-expanded={open} aria-label="Account: {w.active?.name}, {w.full(w.active)}" onclick={toggle}>
        <Avatar name={w.active?.name ?? ""} hue={w.active?.hue ?? 0} size="2.4em" badge={w.ended.includes(w.active?.id ?? "") ? "!" : ""} />
      </button>
    {/snippet}
  </Menu>
{/if}

<style>
  .av {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: 2.75em;
    height: 2.75em;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
  }
  :global([data-idiom="mac"]) .av {
    width: 2.2em;
    height: 2.2em;
    box-shadow: none;
    background: transparent;
  }
</style>
