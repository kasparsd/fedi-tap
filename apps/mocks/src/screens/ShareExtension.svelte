<script>
  // The FediTap Share extension: it does the work inside the sheet. Post card first, then the actions.
  // SwiftUI: a UIHostingController inside NSExtensionContext (iOS) / an NSSharingService-style popover (macOS),
  // content = NavigationStack { TargetView } with .presentationDragIndicator(.hidden) (full height; medium if the
  // extension can ask for it, to verify). Toolbar: Button(role: .close) leading, nothing trailing (no account switcher: each
  // account has its own action card under the post); the title is the object ("Post", "Profile", "Link"), never the app name. On the Mac it is a popover from Safari's Share
  // button: no title bar, no Done; Esc or a click outside closes it, and a draft survives (saved when it closes).
  import { useDevice, useWorld } from "../devices/context.js";
  import Alert from "../kit/Alert.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Composer from "./Composer.svelte";
  import LinkCard from "./LinkCard.svelte";
  import PostCard from "./PostCard.svelte";
  import TargetView from "./TargetView.svelte";

  const w = useWorld();
  const d = useDevice();
  const t = $derived(w.target(w.ui.shareTarget));
  const view = $derived(w.ui.extView);
  const mac = $derived(d.idiom === "mac");
  const title = $derived(t?.kind === "profile" ? "Profile" : t?.kind === "post" ? "Post" : "Link");
</script>

<Sheet detent="large" label="FediTap" popover onclose={() => w.requestClose()}>
  {#if view !== "target"}
    <Composer draft={w.extDraft} where="ext" oncancel={() => (w.ui.extView = "target")} />
  {:else}
    <div class="ext">
      {#if !mac}
        <NavigationBar sheet {title} subtitle={t?.author ? t.author.server : (t?.site ?? "")} onclose={() => w.requestClose()} />
      {/if}
      <div class="body" class:macbody={mac}>
        {#if !w.signedIn}
          <!-- Delay sign-in: the public post is shown first, the actions wait for an account. -->
          {#if t?.kind === "post"}
            <PostCard target={t} />
          {:else if t}
            <div class="keep"><LinkCard target={t.kind === "profile" || t.kind === "failing" ? { ...t, title: t.url.replace("https://", ""), site: "Link kept" } : t} /></div>
          {/if}
          <div class="connect">
            <div class="keep">
              <Row title="Connect an Account" subtitle="FediTap opens, signs you in and brings you back to this link." icon="arrow.up.forward.app" tint onclick={() => w.openAppToConnect()} />
            </div>
          </div>
        {:else}
          <TargetView
            targetId={w.ui.shareTarget}
            where="ext"
            loading={w.ui.loading}
            problem={w.ui.problem}
            onreply={(id) => (t?.kind === "profile" ? w.openMention(id) : w.openReply("ext", id))}
            onwrite={() => w.openWrite()}
          />
        {/if}
      </div>
    </div>
  {/if}
  {#if w.ui.closeEarly}
    <Alert
      style="dialog"
      title="Still Sending"
      message="Your post hasn’t finished sending."
      actions={[
        { label: "Finish in FediTap Later", onclick: () => w.commitCloseEarly() },
        { label: "Keep Waiting", role: "cancel", onclick: () => (w.ui.closeEarly = false) },
      ]}
      onclose={() => (w.ui.closeEarly = false)}
    />
  {/if}
</Sheet>

<style>
  .ext {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    position: relative;
  }
  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.4em 0 5em;
  }
  .macbody {
    padding-top: 0.9em;
  }
  .connect {
    margin-top: 1.2em;
  }
  .keep {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
</style>
