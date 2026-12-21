<script>
  // A macOS window around the scene (title bar with traffic lights), used by the Mac frame only. Sheets and
  // popovers draw inside it, so they attach to the window like on macOS. SwiftUI: WindowGroup / Window.
  /** @type {{ title?: string, children?: import('svelte').Snippet }} */
  let { title = "", children } = $props();
</script>

<div class="win" role="application" aria-label={title || "Window"}>
  <div class="inner">{@render children?.()}</div>
</div>

<style>
  .win {
    position: absolute;
    left: 50%;
    top: 3.4em;
    width: 1000px;
    height: 640px;
    margin-left: -500px;
    border-radius: 14px;
    overflow: hidden;
    background: var(--bg);
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.4), 0 28px 70px rgba(0, 0, 0, 0.4);
    color: var(--label);
    font-size: 13px;
  }
  .inner {
    position: absolute;
    inset: 0;
  }
</style>
