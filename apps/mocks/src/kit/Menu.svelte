<script>
  // SwiftUI: Menu { … } label: { … } — a button that opens a menu of actions; Picker(.menu) builds on it.
  import MenuPanel from "./MenuPanel.svelte";

  /**
   * @type {{
   *   items: import('./MenuPanel.svelte').MenuItem[], open?: boolean, align?: 'start'|'end', up?: boolean, label?: string,
   *   trigger: import('svelte').Snippet<[{ toggle: () => void, open: boolean }]>, full?: boolean
   * }}
   */
  let { items, open = $bindable(false), align = "end", up = false, label = "Menu", trigger, full = false } = $props();
  /** @type {HTMLElement|undefined} */
  let root = $state();

  const toggle = () => {
    open = !open;
  };

  $effect(() => {
    if (!open) return;
    /** @param {Event} e */
    const away = (e) => {
      if (root && !root.contains(/** @type {Node} */ (e.target))) open = false;
    };
    /** @param {KeyboardEvent} e */
    const esc = (e) => {
      if (e.key === "Escape") open = false;
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", esc);
    };
  });
</script>

<div class="menu" class:full bind:this={root}>
  {@render trigger({ toggle, open })}
  {#if open}<MenuPanel {items} {align} {up} {label} onclose={() => (open = false)} />{/if}
</div>

<style>
  .menu {
    position: relative;
    display: inline-flex;
  }
  .full {
    display: flex;
    width: 100%;
  }
</style>
