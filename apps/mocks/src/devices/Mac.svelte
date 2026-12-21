<script>
  // Device frame: a macOS 26 desktop at 1×, 1280×800 pt: wallpaper, the menu bar with the front app's menus, the Dock,
  // and the windows the scene draws. Regular size class, mac idiom (13 pt, no Dynamic Type: the Mac ignores it).
  // The frame reads the World only for the front app and the open menu; the windows are the scene's.
  import { provideDevice, useWorld } from "./context.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import Icon from "../kit/Icon.svelte";
  import MenuPanel from "../kit/MenuPanel.svelte";
  import { frontApp, menusFor } from "./macMenus.js";

  let { theme = "light", children } = $props();
  provideDevice(() => ({ device: "mac", idiom: "mac", sizeClass: "regular" }));
  const w = useWorld();
  const app = $derived(frontApp(w));
  const menus = $derived(menusFor(w));
  const open = $derived(w.ui.mac.menu);
  const dock = [
    { id: "Finder", icon: "house", bg: "linear-gradient(#5ac8fa,#1d7cf2)" },
    { id: "Safari", icon: "safari", bg: "linear-gradient(#fff,#d8e6ff)", fg: "#0a7aff" },
    { id: "FediTap", app: true },
    { id: "Photos", icon: "photo", bg: "linear-gradient(#fff,#f3f3f7)", fg: "#ff6a3d" },
    { id: "Messages", icon: "at", bg: "linear-gradient(#5be26b,#1fb53a)" },
    { id: "Notes", icon: "square.and.pencil", bg: "linear-gradient(#ffe46b,#f6c11b)" },
    { id: "System Settings", icon: "gearshape", bg: "linear-gradient(#b9bcc6,#7d808c)" },
  ];

  /** @param {string} id */
  const toggle = (id) => {
    w.ui.mac.menu = open === id ? "" : id;
    w.ui.mac.sub = "";
  };
</script>

<div class="frame" data-device="mac" data-idiom="mac" data-theme={theme}>
  <div class="screen" data-screen>
    <div class="menubar" role="menubar">
      <svg class="apple" viewBox="0 0 14 17" width="13" height="16" aria-label="Apple menu"><path fill="currentColor" d="M11.6 9c0-2 1.600-3 1.700-3-1-1.400-2.400-1.600-2.900-1.600-1.200-.1-2.400.7-3 .7s-1.600-.7-2.600-.7C3.500 4.400 2.200 5.200 1.500 6.400c-1.400 2.400-.4 6 1 8 .7 1 1.500 2 2.500 2s1.400-.6 2.600-.6 1.500.6 2.600.6 1.800-1 2.500-1.900c.8-1.100 1.100-2.200 1.100-2.300 0 0-2.200-.8-2.200-3.200zM9.500 2.800c.5-.7.900-1.600.8-2.500-.8 0-1.700.5-2.300 1.200-.5.600-.9 1.500-.8 2.400.9.100 1.800-.4 2.300-1.100z"/></svg>
      {#each menus as m, i}
        <div class="mb">
          <button class="top" class:bold={i === 0} class:on={open === m.id} role="menuitem" aria-haspopup="menu" aria-expanded={open === m.id} onclick={() => toggle(m.id)}>{m.label}</button>
          {#if open === m.id}<div class="dd"><MenuPanel items={m.items} align="start" label={m.label} onclose={() => (w.ui.mac.menu = "")} /></div>{/if}
        </div>
      {/each}
      <span class="spacer"></span>
      <span class="status"><Icon name="wifi.slash" size="0.9em" /></span>
      <span>Mon 21 Dec&nbsp;&nbsp;9:41</span>
    </div>
    {#if open}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="away" onclick={() => (w.ui.mac.menu = "")}></div>
    {/if}
    <div class="desk">{@render children?.()}</div>
    <div class="dock" role="toolbar" aria-label="Dock">
      {#each dock as d}
        <div class="slot" title={d.id}>
          {#if d.app}<AppIcon size="3.9em" radius="22%" />{:else}
            <span class="tile" style:background={d.bg} style:color={d.fg ?? "#fff"}><Icon name={d.icon ?? "info.circle"} size="1.7em" /></span>
          {/if}
          {#if d.id === app}<i class="run"></i>{/if}
        </div>
      {/each}
      {#if w.ui.handoff}
        <i class="sep"></i>
        <button class="slot ho" title="Handoff from iPhone: FediTap" onclick={() => { w.ui.handoff = false; w.ui.host = "feditap"; w.ui.app.sheet = "compose"; }}>
          <AppIcon size="3.9em" radius="22%" />
          <span class="badge" aria-hidden="true"><Icon name="mic" size="0.8em" /></span>
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .frame {
    --safe-top: 0px;
    --safe-bottom: 0px;
    width: 1280px;
    height: 800px;
    flex: none;
    border-radius: 12px;
    box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5), 0 30px 60px rgba(0, 0, 0, 0.25);
    overflow: hidden;
    font-size: 13px;
  }
  .screen {
    position: relative;
    width: 100%;
    height: 100%;
    background:
      radial-gradient(60% 70% at 18% 12%, #9fc3ff 0%, transparent 60%),
      radial-gradient(55% 60% at 88% 20%, #e7a5ff 0%, transparent 62%),
      radial-gradient(70% 70% at 70% 100%, #ffb08a 0%, transparent 62%),
      linear-gradient(135deg, #6f95e6, #b284e0 55%, #f3a0b4);
    color: var(--label);
    isolation: isolate;
    overflow: hidden;
  }
  [data-theme="dark"] .screen {
    background:
      radial-gradient(60% 70% at 18% 12%, #2d4a9a 0%, transparent 60%),
      radial-gradient(55% 60% at 88% 20%, #5b2f86 0%, transparent 62%),
      radial-gradient(70% 70% at 70% 100%, #7a2f46 0%, transparent 62%),
      linear-gradient(135deg, #131c3a, #2c1d4a 55%, #42223a);
  }
  .menubar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 28px;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 10px;
    font: 500 13px -apple-system, "SF Pro Text", system-ui, sans-serif;
    background: rgba(255, 255, 255, 0.3);
    -webkit-backdrop-filter: blur(30px) saturate(180%);
    backdrop-filter: blur(30px) saturate(180%);
    color: #000;
    z-index: 300;
  }
  [data-theme="dark"] .menubar {
    background: rgba(20, 20, 26, 0.35);
    color: #fff;
  }
  .apple {
    margin: 0 12px 0 4px;
  }
  .mb {
    position: relative;
  }
  .top {
    height: 22px;
    padding: 0 9px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    font: inherit;
    color: inherit;
  }
  .top.bold {
    font-weight: 700;
  }
  .top:hover,
  .top.on {
    background: rgba(128, 128, 128, 0.28);
  }
  .dd {
    position: absolute;
    left: 0;
    top: 26px;
    z-index: 310;
    color: var(--label);
    font-weight: 400;
  }
  .dd :global(.panel) {
    top: 0;
    min-width: 16em;
  }
  .spacer {
    flex: 1;
  }
  .status {
    display: inline-flex;
    margin-right: 10px;
  }
  .away {
    position: absolute;
    inset: 0;
    z-index: 290;
  }
  .desk {
    position: absolute;
    inset: 0;
  }
  .dock {
    position: absolute;
    left: 50%;
    bottom: 8px;
    transform: translateX(-50%);
    z-index: 250;
    display: flex;
    gap: 9px;
    padding: 7px 10px;
    border-radius: 24px;
    background: rgba(255, 255, 255, 0.3);
    -webkit-backdrop-filter: blur(28px) saturate(180%);
    backdrop-filter: blur(28px) saturate(180%);
    box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.55), 0 8px 24px rgba(0, 0, 0, 0.2);
  }
  [data-theme="dark"] .dock {
    background: rgba(30, 30, 38, 0.4);
    box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.2), 0 8px 24px rgba(0, 0, 0, 0.4);
  }
  .slot {
    position: relative;
    width: 50px;
    height: 50px;
    display: grid;
    place-items: center;
    font-size: 13px;
  }
  .tile {
    width: 50px;
    height: 50px;
    border-radius: 11px;
    display: grid;
    place-items: center;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px rgba(255, 255, 255, 0.5);
  }
  .sep {
    width: 1px;
    margin: 4px 2px;
    background: rgba(255, 255, 255, 0.5);
  }
  .ho {
    border: 0;
    background: none;
    padding: 0;
  }
  .badge {
    position: absolute;
    right: -3px;
    bottom: -3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #fff;
    color: #333;
    display: grid;
    place-items: center;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
  }
  .run {
    position: absolute;
    bottom: -6px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: #fff;
    opacity: 0.85;
  }
</style>
