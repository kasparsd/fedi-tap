<script>
  // SwiftUI has no toast; this is a custom overlay: `.overlay(alignment: .bottom)` with a glass Capsule
  // (.glassEffect(.regular, in: .capsule)), announced to VoiceOver with AccessibilityNotification.Announcement.
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import Progress from "./Progress.svelte";

  /** @type {{ text: string, tone?: 'ok'|'bad', actionLabel?: string, onaction?: () => void, busy?: boolean, bottom?: string }} */
  let { text, tone = "ok", actionLabel = "", onaction, busy = false, bottom = "5em" } = $props();
</script>

<div class="toast" role="status" style:bottom>
  {#if busy}<Progress size="1.2em" />{:else}<span class="ic" class:bad={tone === "bad"}><Icon name={tone === "bad" ? "exclamationmark.triangle" : "checkmark.circle"} /></span>{/if}
  <span class="txt">{text}</span>
  {#if actionLabel && !busy}<Button variant="plain" size="small" onclick={onaction}>{actionLabel}</Button>{/if}
</div>

<style>
  .toast {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    z-index: 70;
    display: flex;
    align-items: center;
    gap: 0.6em;
    max-width: calc(100% - 1.6em);
    width: max-content;
    box-sizing: border-box;
    padding: 0.5em 0.6em 0.5em 1em;
    border-radius: 2em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--glass-shadow), inset 0 0 0 0.5px var(--glass-edge);
    font-size: 0.92em;
  }
  .ic {
    color: var(--green);
    display: inline-flex;
  }
  .ic.bad {
    color: var(--orange);
  }
  .txt {
    flex: 1;
  }
</style>
