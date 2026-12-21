<script>
  // Recent: what you posted and did from this device, newest first, with Finish for a post left waiting in the
  // outbox. A Section inside the Open tab on iPhone; its own sidebar destination on iPad and Mac.
  // SwiftUI: Section("Recent") { ForEach(outbox) { Row } } backed by the shared outbox in the app group.
  import { useWorld } from "../devices/context.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";

  const w = useWorld();
</script>

<Section header="Recent">
  {#each w.outbox.slice(0, 5) as o}
    {@const a = w.account(o.accountId)}
    {#if a}
      <Row title={o.text} subtitle={o.pending ? "Waiting · closed before it finished" : `${w.full(a)} · ${o.time}`}>
        {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2em" />{/snippet}
        {#snippet trailing()}{#if o.pending}<Button variant="bordered" size="small" onclick={() => w.finishPending(o.id)}>Finish</Button>{/if}{/snippet}
      </Row>
    {/if}
  {/each}
  {#if !w.outbox.length}
    <ContentUnavailable icon="clock" title="Nothing yet" description="What you like, repost, follow or post from this device shows up here." />
  {/if}
</Section>
