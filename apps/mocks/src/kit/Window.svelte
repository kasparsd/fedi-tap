<script>
  // A macOS 26 window: large corner radius, traffic lights, an optional full-height sidebar and a toolbar of glass
  // items. Sheets and popovers draw inside `.body`, so they attach to the window the way macOS does.
  // SwiftUI: WindowGroup / Window / Settings scenes; NavigationSplitView supplies the sidebar and `.toolbar`
  // the glass items; `.windowResizability` and `.defaultSize` give the size. Positions here are the desktop's.
  /**
   * @type {{
   *   title?: string, x?: number, y?: number, width?: number, height?: number, active?: boolean,
   *   closeOnly?: boolean, sidebar?: import('svelte').Snippet, toolbar?: import('svelte').Snippet,
   *   children?: import('svelte').Snippet, z?: number, label?: string
   * }}
   */
  let { title = "", x = 60, y = 42, width = 1160, height = 650, active = true, closeOnly = false, sidebar, toolbar, children, z = 1, label = "" } = $props();
</script>

<div
  class="win"
  class:active
  class:hasside={!!sidebar}
  role="group"
  aria-label={label || title || "Window"}
  style:left="{x}px"
  style:top="{y}px"
  style:width="{width}px"
  style:height="{height}px"
  style:z-index={z}
>
  <div class="clip">
    {#if sidebar}<div class="sb">{@render sidebar()}</div>{/if}
    <div class="main">
      {#if toolbar}<div class="tb" class:room={!sidebar}>{@render toolbar()}</div>{/if}
      <div class="body">{@render children?.()}</div>
    </div>
  </div>
  <div class="lights" class:off={!active} class:closeonly={closeOnly} aria-hidden="true"><i></i><i></i><i></i></div>
</div>

<style>
  .win {
    position: absolute;
    border-radius: 26px;
    background: var(--bg);
    color: var(--label);
    font-size: 13px;
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.3), 0 8px 24px rgba(0, 0, 0, 0.18);
    isolation: isolate;
  }
  .win.active {
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.35), 0 24px 70px rgba(0, 0, 0, 0.38), inset 0 0 0 0.5px rgba(255, 255, 255, 0.25);
  }
  /* The clip layer is separate from the shadow so backdrop-filter children round with the corners. */
  .clip {
    position: absolute;
    inset: 0;
    display: flex;
    border-radius: 26px;
    overflow: hidden;
    clip-path: inset(0 round 26px);
  }
  .sb {
    flex: none;
    display: flex;
    position: relative;
    z-index: 2;
  }
  .main {
    flex: 1;
    min-width: 0;
    position: relative;
    display: flex;
    flex-direction: column;
  }
  .tb {
    flex: none;
    min-height: 3.5em;
    display: flex;
    align-items: center;
    gap: 0.5em;
    padding: 0.35em 1em;
    box-sizing: border-box;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border-bottom: 0.5px solid var(--sep);
    z-index: 5;
  }
  .tb.room {
    padding-left: 84px;
  }
  .body {
    flex: 1;
    min-height: 0;
    position: relative;
    overflow: hidden;
  }
  .lights {
    position: absolute;
    top: 19px;
    left: 20px;
    display: flex;
    gap: 8px;
    z-index: 20;
  }
  .lights i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ff5f57;
    box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.2);
  }
  .lights i:nth-child(2) {
    background: #febc2e;
  }
  .lights i:nth-child(3) {
    background: #28c840;
  }
  .lights.off i,
  .lights.closeonly i:nth-child(n + 2) {
    background: var(--label3);
  }
</style>
