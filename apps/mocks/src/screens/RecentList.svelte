<script>
  // Recent: what you posted and did from this device, newest first, with Finish for a post left waiting in the
  // outbox. Icon-only post actions here (the labelled buttons are for the Share card, O4).
  // SwiftUI: List { ForEach(outbox) { Row } } backed by the shared outbox in the app group; ContentUnavailableView when empty.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  const w = useWorld();
</script>

{#if w.outbox.length}
  <Section>
    {#each w.outbox.slice(0, 8) as o}
      {@const a = w.account(o.accountId)}
      {#if a}
        <Row title={o.text} subtitle={o.pending ? "Waiting · closed before it finished" : `${w.full(a)} · ${o.time}`}>
          {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2em" />{/snippet}
          {#snippet trailing()}{#if o.pending}<Button variant="bordered" size="small" onclick={() => w.finishPending(o.id)}>Finish</Button>{/if}{/snippet}
        </Row>
      {/if}
    {/each}
  </Section>
{:else}
  <ContentUnavailable icon="clock" title="No Recent Activity" description="What you like, repost, follow or post from this device shows up here." />
{/if}
