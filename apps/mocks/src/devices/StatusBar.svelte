<script>
  // The system status bar: clock left, signal / Wi-Fi / battery right. Decoration only.
  import { useDevice } from "./context.js";
  const d = useDevice();
</script>

<div class="bar" class:wide={d.sizeClass === "regular"} aria-hidden="true">
  <span class="time">9:41</span>
  <span class="right">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M1.5 4.2a10 10 0 0 1 14 0M4 7a6.5 6.5 0 0 1 9 0"/><circle cx="8.5" cy="10" r="1" fill="currentColor" stroke="none"/></svg>
    <svg width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x=".5" y=".5" width="22" height="12" rx="3.8" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="19" height="9" rx="2.5" fill="currentColor"/><path d="M24 4.5v4c.9-.3 1.5-1.2 1.5-2s-.6-1.7-1.5-2z" fill="currentColor" opacity=".5"/></svg>
  </span>
</div>

<style>
  .bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 54px;
    padding: 0 32px 0 38px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font: 600 17px -apple-system, "SF Pro Text", system-ui, sans-serif;
    color: var(--label);
    z-index: 90;
    pointer-events: none;
  }
  .bar.wide {
    height: 24px;
    padding: 0 24px;
    font-size: 13px;
  }
  .time {
    letter-spacing: -0.2px;
    padding-top: 4px;
  }
  .right {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-top: 4px;
  }
</style>
