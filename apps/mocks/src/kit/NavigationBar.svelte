<script>
  import Button from "./Button.svelte";
  // SwiftUI: NavigationStack + .navigationTitle(_:) with .navigationBarTitleDisplayMode(.large | .inline),
  // and .toolbar { ToolbarItem(placement: .topBarLeading / .topBarTrailing) } — iOS 26 draws toolbar
  // items as Liquid Glass buttons. On the Mac the same toolbar sits in the window's title bar.
  // `onback` is the standard back button of a pushed NavigationStack screen (a chevron-only glass circle, no text,
  // swipe from the edge comes free in SwiftUI); `onclose` is Button(role: .close), the glass xmark of a sheet.
  /**
   * @type {{
   *   title?: string, large?: boolean, sheet?: boolean, leading?: import('svelte').Snippet,
   *   trailing?: import('svelte').Snippet, accessory?: import('svelte').Snippet, subtitle?: string,
   *   onback?: () => void, onclose?: () => void
   * }}
   */
  let { title = "", large = false, sheet = false, leading, trailing, accessory, subtitle = "", onback, onclose } = $props();
</script>

<header class="nav" class:sheet class:large>
  <div class="bar">
    <div class="side lead">
      {#if onback}<Button variant="glass" tone="label" iconOnly icon="chevron.left" label="Back" onclick={onback} />{/if}
      {#if onclose}<Button variant="glass" tone="label" iconOnly icon="xmark" label="Close" onclick={onclose} />{/if}
      {@render leading?.()}
    </div>
    <div class="center">
      <h1 class="inline-title">{title}</h1>
      {#if subtitle}<div class="subtitle">{subtitle}</div>{/if}
    </div>
    <div class="side trail">{@render trailing?.()}</div>
  </div>
  {#if large}<div class="lt"><h1 class="large-title">{title}</h1></div>{/if}
  {#if accessory}<div class="accessory">{@render accessory()}</div>{/if}
</header>

<style>
  .nav {
    flex: none;
    padding-top: var(--safe-top, 0px);
    position: relative;
    z-index: 5;
  }
  .nav.sheet {
    padding-top: 0.55em;
  }
  .bar {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    min-height: 2.75em;
    padding: 0.15em 0.9em;
    gap: 0.5em;
  }
  .side {
    display: flex;
    gap: 0.5em;
    align-items: center;
  }
  .trail {
    justify-content: flex-end;
  }
  .center {
    text-align: center;
    min-width: 0;
  }
  .inline-title {
    margin: 0;
    font-size: 1em;
    font-weight: 600;
    white-space: nowrap;
  }
  .subtitle {
    font-size: 0.7em;
    color: var(--label2);
  }
  /* The title shares the list's content margin (padding on the wrapper, not on the big h1: em would scale it). */
  .lt {
    padding: 0 var(--inset) 0.3em;
  }
  .large-title {
    margin: 0;
    font-size: 2.05em;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.15;
  }
  .accessory {
    padding: 0 var(--inset) 0.5em;
  }
  :global([data-idiom="touch"]) .large .center {
    visibility: hidden;
  }
  /* macOS: the navigation title is the window toolbar's title, left aligned next to the leading items; a
     sheet keeps the centred title. Large titles do not exist on the Mac. */
  :global([data-idiom="mac"]) .nav {
    padding-top: 0;
  }
  :global([data-idiom="mac"]) .lt {
    display: none;
  }
  :global([data-idiom="mac"]) .bar {
    min-height: 3.5em;
    padding: 0.35em 0.9em;
    grid-template-columns: auto 1fr auto;
  }
  :global([data-idiom="mac"]) .center {
    text-align: left;
    display: flex;
    align-items: baseline;
    gap: 0.6em;
    padding-left: 0.3em;
  }
  :global([data-idiom="mac"]) .inline-title {
    font-size: 1.15em;
    font-weight: 700;
  }
  :global([data-idiom="mac"]) .subtitle {
    font-size: 0.92em;
  }
  :global([data-idiom="mac"]) .nav.sheet .bar {
    grid-template-columns: 1fr auto 1fr;
    min-height: 3em;
  }
  :global([data-idiom="mac"]) .nav.sheet .center {
    display: block;
    text-align: center;
    padding: 0;
  }
  :global([data-idiom="mac"]) .nav.sheet .inline-title {
    font-size: 1em;
    font-weight: 600;
  }
</style>
