<script>
  // SwiftUI: .sheet(isPresented:) { … } with .presentationDetents([.medium, .large]) and
  // .presentationDragIndicator(.visible). iOS 26 sheets have large corner radii and a translucent edge.
  // The grabber is only drawn for a resizable sheet (several detents), as the HIG says; a compose sheet and the
  // full-height Share card have none (.presentationDragIndicator(.hidden)).
  // Compact: bottom sheet. Regular + touch: centred form sheet. Mac: window-attached sheet from the title bar.
  import { useDevice } from "../devices/context.js";

  /** @type {{ detent?: 'medium'|'large'|'fit', onclose?: () => void, grabber?: boolean, label?: string, children?: import('svelte').Snippet, dim?: boolean, popover?: boolean }} */
  let { detent = "large", onclose, grabber = false, label = "Sheet", children, dim = true, popover = false } = $props();
  const d = useDevice();

  /** @param {KeyboardEvent} e */
  const onkey = (e) => {
    if (e.key === "Escape") onclose?.();
  };
</script>

<svelte:window onkeydown={onkey} />

<div class="layer" class:dim={dim && !(popover && d.idiom === "mac")}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={onclose}></div>
  <div
    class="sheet {detent}"
    class:form={d.sizeClass === "regular" && d.idiom === "touch"}
    class:macsheet={d.idiom === "mac" && !popover}
    class:macpop={d.idiom === "mac" && popover}
    role="dialog"
    aria-modal="true"
    aria-label={label}
  >
    {#if grabber && d.sizeClass === "compact"}<div class="grabber" aria-hidden="true"></div>{/if}
    {@render children?.()}
  </div>
  {#if popover && d.idiom === "mac"}<div class="arrow" aria-hidden="true"></div>{/if}
</div>

<style>
  .layer {
    position: absolute;
    inset: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
  }
  .scrim {
    position: absolute;
    inset: 0;
    background: transparent;
  }
  .dim .scrim {
    background: var(--scrim);
  }
  .sheet {
    position: relative;
    width: 100%;
    display: flex;
    flex-direction: column;
    background: var(--sheet);
    border-radius: var(--radius-sheet) var(--radius-sheet) 0 0;
    box-shadow: 0 -8px 40px rgba(0, 0, 0, 0.25), inset 0 0.5px 0 var(--glass-edge);
    overflow: hidden;
    padding-bottom: var(--safe-bottom, 0px);
    box-sizing: border-box;
    animation: rise 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
  }
  .large {
    height: calc(100% - 3.1em);
    margin-top: 3.1em;
  }
  .medium {
    height: 52%;
  }
  .fit {
    max-height: calc(100% - 3.1em);
  }
  .grabber {
    position: absolute;
    top: 0.45em;
    left: 50%;
    width: 2.4em;
    height: 0.3em;
    margin-left: -1.2em;
    border-radius: 0.2em;
    background: var(--label3);
    z-index: 3;
  }
  /* Regular width (iPad): centred form sheet */
  .form {
    align-self: center;
    justify-content: center;
    width: 40em;
    max-width: calc(100% - 4em);
    height: min(46em, calc(100% - 4em));
    margin: auto;
    border-radius: var(--radius-sheet);
    padding-bottom: 0;
  }
  .layer:has(.form) {
    justify-content: center;
  }
  /* Mac: attached sheet */
  .macsheet {
    background: var(--sheet);
    width: 32em;
    max-width: calc(100% - 2em);
    height: auto;
    max-height: calc(100% - 3em);
    margin: 0 auto;
    align-self: center;
    border-radius: 0 0 var(--radius-sheet) var(--radius-sheet);
    padding-bottom: 0;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
  }
  .layer:has(.macsheet) {
    justify-content: flex-start;
  }
  .macsheet.large,
  .macsheet.medium {
    height: 34em;
  }
  /* Mac popover (Share extension, anchored under the toolbar's Share button, with an arrow) */
  .macpop {
    position: absolute;
    top: 3.9em;
    right: 5.2em;
    width: 29em;
    height: 44em;
    max-height: calc(100% - 5em);
    margin: 0;
    border-radius: 0.9em;
    padding-bottom: 0;
    box-shadow: 0 14px 50px rgba(0, 0, 0, 0.34), 0 0 0 0.5px var(--sep);
  }
  .arrow {
    position: absolute;
    z-index: 41;
    top: 3.45em;
    right: 7.4em;
    width: 0.9em;
    height: 0.9em;
    background: var(--sheet);
    transform: rotate(45deg);
    border-radius: 0.15em 0 0 0;
    box-shadow: -0.5px -0.5px 0 var(--sep);
    pointer-events: none;
  }
  .layer:has(.macpop) {
    justify-content: flex-start;
  }
  @keyframes rise {
    from {
      transform: translateY(18%);
      opacity: 0.4;
    }
  }
</style>
