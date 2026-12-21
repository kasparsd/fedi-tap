<script>
  // The status under the actions: what just happened and as whom ("Liked as @mira@social.example"), or why it failed
  // with a Retry. It replaces the toast: feedback sits next to the thing it describes (HIG Feedback), is announced to
  // VoiceOver, and the success state is also in the button itself (filled symbol, "Liked") plus a haptic.
  // SwiftUI: a `Text(status).font(.footnote).foregroundStyle(.secondary)` row with `.accessibilityAddTraits(.updatesFrequently)`;
  // on change `AccessibilityNotification.Announcement(status).post()` and `.sensoryFeedback(.success | .error, trigger: status)`.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";

  const w = useWorld();
  const s = $derived(w.ui.status);
</script>

<div class="line" role="status" aria-live="polite">
  {#if s}
    {#if s.tone === "bad"}
      <span class="bad"><Icon name="exclamationmark.triangle" /></span>
      <span class="txt">{s.text}</span>
      {#if s.retry}<Button variant="plain" size="small" icon="arrow.clockwise" onclick={() => w.retryStatus()}>Retry</Button>{/if}
    {:else}
      <span class="txt">{s.text}</span>
    {/if}
  {/if}
</div>

<style>
  .line {
    display: flex;
    align-items: center;
    gap: 0.5em;
    margin: 0.7em var(--inset) 0;
    min-height: 1.4em;
    font-size: var(--t-footnote, 0.82em);
    color: var(--label2);
  }
  .line:empty {
    display: none;
  }
  .bad {
    color: var(--orange);
    display: inline-flex;
  }
  .txt {
    flex: 1;
    min-width: 0;
  }
</style>
