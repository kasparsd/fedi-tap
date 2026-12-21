<script>
  // "Acting as": the connected accounts as avatars, one tap to switch. Shown only with more than one account.
  // SwiftUI: a HStack of Buttons (or Picker(.segmented) with avatar labels); selection drives the actions below.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";

  const w = useWorld();
</script>

{#if w.here.length > 1}
  <div class="sw" role="group" aria-label="Acting as">
    <div class="avs">
      {#each w.here as a}
        <button class="av" aria-pressed={a.id === w.active?.id} aria-label="{a.name}, {w.full(a)}" onclick={() => w.switchAccount(a.id)}>
          <Avatar name={a.name} hue={a.hue} size="2.4em" ring={a.id === w.active?.id} badge={w.ended.includes(a.id) ? "!" : ""} />
        </button>
      {/each}
    </div>
    <div class="as"><span>Acting as</span><strong>{w.full(w.active)}</strong></div>
  </div>
{/if}

<style>
  .sw {
    display: flex;
    align-items: center;
    gap: 0.9em;
    padding: 0 var(--inset) 0.9em;
  }
  .avs {
    display: flex;
    gap: 0.5em;
  }
  .av {
    border: 0;
    padding: 0.2em;
    background: transparent;
    border-radius: 50%;
  }
  .as {
    display: flex;
    flex-direction: column;
    min-width: 0;
    font-size: 0.85em;
  }
  .as span {
    color: var(--label2);
  }
  .as strong {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
</style>
