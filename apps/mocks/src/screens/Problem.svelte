<script>
  // The error states, as ContentUnavailableView with the one next step each. Plain wording, no codes.
  // SwiftUI: ContentUnavailableView(title, systemImage:, description:) { Button("Try Again") }.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";

  /** @type {{ kind: 'offline'|'refused'|'notfound'|'plain'|'ended'|'unsupported', where?: 'ext'|'app', onwrite?: () => void }} */
  let { kind, where = "ext", onwrite } = $props();
  const w = useWorld();
  const target = $derived(w.target(w.ui.shareTarget));
  const host = $derived(target?.author?.server ?? (target?.url ? new URL(target.url).host : "the server"));

  const reconnect = () => w.reconnect(w.active?.id ?? "", where);
</script>

<div role="alert" aria-live="polite">
  {#if kind === "offline"}
    <ContentUnavailable icon="wifi.slash" title="No Internet Connection" description="FediTap needs a connection to look up this link.">
      <Button variant="bordered" icon="arrow.clockwise" onclick={() => w.loadShared()}>Try Again</Button>
    </ContentUnavailable>
  {:else if kind === "refused"}
    <ContentUnavailable icon="exclamationmark.triangle" title="Can’t Reach {host}" description="The server may be down or may not allow this link. Nothing was sent.">
      <Button variant="bordered" icon="arrow.clockwise" onclick={() => w.loadShared()}>Try Again</Button>
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else if kind === "notfound"}
    <ContentUnavailable icon="magnifyingglass" title="Couldn’t find that post" description="It may have been deleted, or the server hides it from other servers.">
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else if kind === "plain"}
    <ContentUnavailable icon="globe" title="Nothing to Act On Here" description="This link isn’t a post FediTap can find on the Fediverse or Bluesky.">
      <Button variant="bordered" icon="arrow.up.forward.app">Open in Browser</Button>
    </ContentUnavailable>
  {:else if kind === "unsupported"}
    <ContentUnavailable icon="exclamationmark.triangle" title="This server isn’t supported" description="{host} doesn’t offer a way for apps to act on its posts.">
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else}
    <ContentUnavailable icon="person.crop.circle.badge.exclamationmark" title="Signed Out" description="{w.full(w.active)} was signed out on this device. FediTap keeps {w.pending ? `your ${w.pending.kind}` : 'what you started'} ready; after you sign in, tap it to send.">
      <Button variant="borderedProminent" onclick={reconnect}>Sign In</Button>
    </ContentUnavailable>
  {/if}
</div>
