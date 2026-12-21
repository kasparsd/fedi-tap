<script>
  // SwiftUI: Menu { Toggle … } label: { … } primaryAction: { … } (a tap does the button's job, a long press opens the menu) or
  // .contextMenu { … }; right-click or the Menu key elsewhere. `open` can be set to show it. With no items it does nothing.
  // The menu is also reachable without a long press through the account menu in the toolbar and VoiceOver custom actions.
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
    if (!items.length) return;
    timer = setTimeout(() => {
      open = true;
      swallow = true;
    }, 450);
  };
  const stop = () => clearTimeout(timer);

  /** @param {MouseEvent} e */
  const ctx = (e) => {
    if (!items.length) return;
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
