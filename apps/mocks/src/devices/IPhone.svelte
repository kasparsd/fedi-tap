<script>
  // Device frame only: iPhone 17 Pro, 393×852 pt, Dynamic Island, status bar, home indicator.
  // Provides the compact size class and the touch idiom to everything inside.
  import { provideDevice } from "./context.js";
  import StatusBar from "./StatusBar.svelte";

  let { theme = "light", scale = 1, children } = $props();
  provideDevice(() => ({ device: "iphone", idiom: "touch", sizeClass: "compact" }));
</script>

<div class="frame" data-device="iphone" data-idiom="touch" data-theme={theme} style:--dt={scale}>
  <div class="screen" data-screen>
    <div class="content">{@render children?.()}</div>
    <StatusBar />
    <div class="island" aria-hidden="true"></div>
    <div class="home" aria-hidden="true"></div>
  </div>
</div>

<style>
  .frame {
    --safe-top: 59px;
    --safe-bottom: 34px;
    width: 393px;
    height: 852px;
    box-sizing: content-box;
    padding: 10px;
    border-radius: 66px;
    background: #1a1a1c;
    box-shadow: 0 0 0 2px #3a3a3c inset, 0 30px 60px rgba(0, 0, 0, 0.25);
    flex: none;
  }
  .screen {
    position: relative;
    width: 393px;
    height: 852px;
    border-radius: 56px;
    overflow: hidden;
    background: var(--bg);
    color: var(--label);
    isolation: isolate;
  }
  .content {
    position: absolute;
    inset: 0;
  }
  .island {
    position: absolute;
    top: 11px;
    left: 50%;
    width: 124px;
    height: 36px;
    margin-left: -62px;
    border-radius: 20px;
    background: #000;
    z-index: 100;
  }
  .home {
    position: absolute;
    bottom: 8px;
    left: 50%;
    width: 140px;
    height: 5px;
    margin-left: -70px;
    border-radius: 3px;
    background: var(--label);
    opacity: 0.9;
    z-index: 100;
    pointer-events: none;
  }
</style>
