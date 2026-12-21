<script>
  // SwiftUI: .contextMenu { … } on a view. Long press on touch, right-click or the Menu key
  // elsewhere; the quick tap still does the control's own job. `open` can be set to show it.
  import MenuPanel from "./MenuPanel.svelte";

  /**
   * @type {{
   *   items: import('./MenuPanel.svelte').MenuItem[], open?: boolean, label?: string, up?: boolean,
   *   align?: 'start'|'end', children: import('svelte').Snippet
   * }}
   */
  let { items, open = $bindable(false), label = "Actions", up = false, align = "start", children } = $props();
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;
  let swallow = false;
  /** @type {HTMLElement|undefined} */
  let root = $state();

  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      open = true;
      swallow = true;
    }, 450);
  };
  const stop = () => clearTimeout(timer);

  /** @param {MouseEvent} e */
  const ctx = (e) => {
    e.preventDefault();
    open = true;
  };

  /** Eat the click that ends a long press so it doesn't also trigger the button. */
  /** @param {MouseEvent} e */
  const click = (e) => {
    if (swallow) {
      e.stopPropagation();
      e.preventDefault();
      swallow = false;
    }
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

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="ctx"
  bind:this={root}
  oncontextmenu={ctx}
  onpointerdown={start}
  onpointerup={stop}
  onpointerleave={stop}
  onclickcapture={click}
>
  {@render children()}
  {#if open}<MenuPanel {items} {label} {up} {align} onclose={() => (open = false)} />{/if}
</div>

<style>
  .ctx {
    position: relative;
    display: block;
  }
  .ctx :global(.panel) {
    min-width: 20em;
    max-width: 21em;
  }
</style>
