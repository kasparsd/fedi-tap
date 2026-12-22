<script>
  // The picture's description (alt text), pushed from the ALT badge: the picture, a multi-line editor with its own counter
  // (Mastodon allows 1,500 characters), Done saves. Back discards. Descriptions are asked for, never required.
  // SwiftUI: a pushed screen (or a medium-detent sheet) with Image(…), TextEditor(text:) and a counter in the keyboard bar;
  // toolbar: back chevron + Done (prominent).
  import Button from "../kit/Button.svelte";
  import Keyboard from "../kit/Keyboard.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Section from "../kit/Section.svelte";
  import TextEditor from "../kit/TextEditor.svelte";
  import Thumb from "../kit/Thumb.svelte";
  import { useWorld } from "../devices/context.js";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft>, index: number, keyboard?: boolean }} */
  let { draft, index, keyboard = false } = $props();
  const w = useWorld();
  const img = $derived(draft.images[index]);
  let text = $state("");
  $effect.pre(() => {
    text = draft.images[index]?.alt ?? "";
  });
  const done = () => {
    draft.images[index].alt = text.trim();
    w.ui.alt = null;
  };
</script>

<NavigationBar sheet title="Description" onback={() => (w.ui.alt = null)}>
  {#snippet trailing()}<Button variant="glassProminent" onclick={done}>Done</Button>{/snippet}
</NavigationBar>
<List label="Description">
  <div class="pic"><div class="p"><Thumb hue={img.hue} scene={img.scene} radius="1em" ratio="16 / 10" /></div></div>
  <Section footer="Describe what is in the picture for people who can’t see it.">
    <TextEditor bind:value={text} label="Description" id="alt-text" placeholder="Add a description" rows={4} limit={1500} />
  </Section>
</List>
{#if keyboard}<Keyboard />{/if}

<style>
  .pic {
    padding: 0 var(--inset) 1em;
    display: flex;
    justify-content: center;
  }
  .p {
    width: 100%;
    max-width: 22em;
  }
</style>
