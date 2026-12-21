<script>
  // The FediTap mark (the connected five-armed ⁂), drawn from public/icons/glyph.svg as a mask so it takes the
  // surrounding text colour. Use it for the wordmark and in-app glyphs; never retype it as the ⁂ character.
  // SwiftUI: `Image("Mark")` from the asset catalog, `.renderingMode(.template)`.
  /** @type {{ size?: string, background?: string }} */
  let { size = "1.1em", background = "currentColor" } = $props();
  const base = import.meta.env.BASE_URL;
</script>

<span class="mark" aria-hidden="true" style:width={size} style:background style:--glyph="url({base}icons/glyph.svg)"></span>

<style>
  .mark {
    display: inline-block;
    flex: none;
    aspect-ratio: 377.36 / 333.5;
    vertical-align: -0.1em;
    -webkit-mask: var(--glyph) center / contain no-repeat;
    mask: var(--glyph) center / contain no-repeat;
  }
</style>
