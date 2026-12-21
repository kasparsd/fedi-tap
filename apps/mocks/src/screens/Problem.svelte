<script>
  // The error states, as ContentUnavailableView with the one next step each. Plain wording, no codes.
  // SwiftUI: ContentUnavailableView(title, systemImage:, description:) { Button("Try again") }.
  import { useWorld } from "../devices/context.js";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";

  /** @type {{ kind: 'offline'|'refused'|'notfound'|'plain'|'ended'|'unsupported', where?: 'ext'|'app', onwrite?: () => void }} */
  let { kind, where = "ext", onwrite } = $props();
  const w = useWorld();
  const target = $derived(w.target(w.ui.shareTarget));
  const host = $derived(target?.author?.server ?? (target?.url ? new URL(target.url).host : "the server"));

  function reconnect() {
    const id = w.active?.id ?? "";
    if (where === "ext") {
      w.ui.app.openTarget = w.ui.shareTarget;
      w.closeShare();
      w.ui.host = "feditap";
    }
    w.beginConnect(w.account(id)?.server ?? "", id);
  }
</script>

<div role="alert" aria-live="polite">
  {#if kind === "offline"}
    <ContentUnavailable icon="wifi.slash" title="You’re offline" description="FediTap keeps the link. Nothing was sent.">
      <Button variant="bordered" icon="arrow.clockwise" onclick={() => w.loadShared()}>Try again</Button>
    </ContentUnavailable>
  {:else if kind === "refused"}
    <ContentUnavailable icon="exclamationmark.triangle" tone="warn" title="{host} didn’t answer" description="The server may be down or may not allow this link. Nothing was sent.">
      <Button variant="bordered" icon="arrow.clockwise" onclick={() => w.loadShared()}>Try again</Button>
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else if kind === "notfound"}
    <ContentUnavailable icon="magnifyingglass" title="Couldn’t find that post" description="It may have been deleted, or the server hides it from other servers.">
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else if kind === "plain"}
    <ContentUnavailable icon="globe" title="This link isn’t on the Fediverse" description="There is no post to like or repost here. You can still share it.">
      <Button variant="borderedProminent" icon="square.and.pencil" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else if kind === "unsupported"}
    <ContentUnavailable icon="exclamationmark.triangle" tone="warn" title="This server isn’t supported" description="{host} doesn’t offer a way for apps to act on its posts.">
      <Button variant="plain" onclick={onwrite}>Write a Post with This Link</Button>
    </ContentUnavailable>
  {:else}
    <ContentUnavailable icon="lock" tone="warn" title="Your session ended" description="{w.full(w.active)} was signed out on this device. FediTap keeps {w.pending ? `your ${w.pending.kind}` : 'what you started'} ready; after you reconnect, tap it to send.">
      <Button variant="borderedProminent" onclick={reconnect}>{where === "ext" ? "Connect in FediTap" : "Reconnect"}</Button>
    </ContentUnavailable>
  {/if}
</div>
