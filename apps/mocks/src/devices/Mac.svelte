<script>
  // Device frame only: a macOS 26 desktop (1280×800 pt) with the menu bar and one app window.
  // Regular size class, mac idiom. The window area is the default slot; the `menubar` slot-less
  // props say which app is in front. The polish pass adds the Dock and several windows.
  import { provideDevice } from "./context.js";

  let { theme = "light", scale = 1, appName = "Safari", children } = $props();
  provideDevice(() => ({ device: "mac", idiom: "mac", sizeClass: "regular" }));
</script>

<div class="frame" data-device="mac" data-idiom="mac" data-theme={theme} style:--dt={scale}>
  <div class="screen" data-screen>
    <div class="menubar">
      <span class="apple"></span>
      <strong>{appName}</strong>
      <span>File</span><span>Edit</span><span>View</span><span>History</span><span>Window</span><span>Help</span>
      <span class="spacer"></span>
      <span>Mon 9:41</span>
    </div>
    <div class="desk">{@render children?.()}</div>
  </div>
</div>

<style>
  .frame {
    --safe-top: 0px;
    --safe-bottom: 0px;
    width: 1280px;
    height: 800px;
    flex: none;
    border-radius: 14px;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5), 0 30px 60px rgba(0, 0, 0, 0.25);
    overflow: hidden;
  }
  .screen {
    position: relative;
    width: 100%;
    height: 100%;
    background: linear-gradient(135deg, #5b7fd6, #a46fd1 55%, #f08fa6);
    color: var(--label);
    isolation: isolate;
  }
  [data-theme="dark"] .screen {
    background: linear-gradient(135deg, #1c2a52, #3b2760 55%, #5b2a49);
  }
  .menubar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 28px;
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 0 14px;
    font: 500 13px -apple-system, "SF Pro Text", system-ui, sans-serif;
    background: rgba(255, 255, 255, 0.35);
    backdrop-filter: blur(30px) saturate(180%);
    color: #000;
    z-index: 200;
  }
  [data-theme="dark"] .menubar {
    background: rgba(30, 30, 34, 0.45);
    color: #fff;
  }
  .apple {
    width: 12px;
    height: 14px;
    border-radius: 6px 6px 7px 7px;
    background: currentColor;
  }
  .spacer {
    flex: 1;
  }
  .desk {
    position: absolute;
    inset: 28px 0 0 0;
  }
</style>
