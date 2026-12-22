<script>
  // "Post From": the pushed multi-select of connected accounts. A checkmark marks each account the post goes to; at
  // least one stays. What an account can't do is said in the footer ("Images won't go to blog.example").
  // SwiftUI: List(accounts, selection: $selected) { … } with .environment(\.editMode, .constant(.active)) or Toggle rows;
  // Section(footer:) carries the capability notes.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft> }} */
  let { draft } = $props();
  const w = useWorld();
  const chosen = $derived(w.fromAccounts(draft));
  const gaps = $derived(w.gaps(draft));
</script>

<NavigationBar sheet title="Post From" onback={() => (w.ui.fromOpen = false)} />
<List label="Post From">
  <Section footer={gaps.map((g) => g.text).join(" ")}>
    {#each w.here as a}
      <Row title={a.name} subtitle="@{a.handle}@{a.server}{!a.caps.images ? ' · No images' : ''}" selected={chosen.some((c) => c.id === a.id)} onclick={() => w.toggleFrom(draft, a.id)}>
        {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.2em" />{/snippet}
      </Row>
    {/each}
  </Section>
</List>
