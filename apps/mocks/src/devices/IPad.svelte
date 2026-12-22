<script>
  // Device frame only: iPad Pro 11" landscape, 1180×820 pt. Regular size class, touch idiom.
  // Split View / Slide Over: not yet; the polish pass adds them (render two child panes narrower
  // than 700 pt and provide the compact size class to the narrow one).
  import { provideDevice } from "./context.js";
  import StatusBar from "./StatusBar.svelte";

  let { theme = "light", scale = 1, children } = $props();
  provideDevice(() => ({ device: "ipad", idiom: "touch", sizeClass: "regular" }));
</script>

<div class="frame" data-device="ipad" data-idiom="touch" data-theme={theme} style:--dt={scale}>
  <div class="screen" data-screen>
    <div class="content">{@render children?.()}</div>
    <StatusBar />
    <div class="home" aria-hidden="true"></div>
  </div>
</div>

<style>
  .frame {
    --safe-top: 24px;
    --safe-bottom: 20px;
    width: 1180px;
    height: 820px;
    box-sizing: content-box;
    padding: 18px;
    border-radius: 44px;
    background: #1a1a1c;
    box-shadow: 0 0 0 2px #3a3a3c inset, 0 30px 60px rgba(0, 0, 0, 0.25);
    flex: none;
  }
  .screen {
    position: relative;
    width: 1180px;
    height: 820px;
    border-radius: 26px;
    overflow: hidden;
    background: var(--bg);
    color: var(--label);
    isolation: isolate;
  }
  .content {
    position: absolute;
    inset: 0;
  }
  .home {
    position: absolute;
    bottom: 7px;
    left: 50%;
    width: 220px;
    height: 5px;
    margin-left: -110px;
    border-radius: 3px;
    background: var(--label);
    opacity: 0.8;
    z-index: 100;
    pointer-events: none;
  }
</style>
