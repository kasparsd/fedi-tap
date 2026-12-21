<script>
  // The FediTap Share extension: it does the work inside the sheet. Post card first, then the actions.
  // SwiftUI: a UIHostingController inside NSExtensionContext (iOS) / an NSSharingService-style view (macOS),
  // content = NavigationStack { TargetView } with .presentationDetents([.large]). Done calls completeRequest.
  import { useWorld } from "../devices/context.js";
  import Alert from "../kit/Alert.svelte";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Sheet from "../kit/Sheet.svelte";
  import Toast from "../kit/Toast.svelte";
  import AccountSwitcher from "./AccountSwitcher.svelte";
  import Composer from "./Composer.svelte";
  import LinkCard from "./LinkCard.svelte";
  import TargetView from "./TargetView.svelte";

  const w = useWorld();
  const t = $derived(w.target(w.ui.shareTarget));
  const view = $derived(w.ui.extView);
  const toast = $derived(w.ui.toast);
  const busyUndo = $derived(w.ui.busy === "undo");
  const oia = $derived(w.ui.openInApp);
</script>

<Sheet detent="large" label="FediTap" popover onclose={() => w.requestClose()}>
  {#if view !== "target"}
    <Composer draft={w.extDraft} where="ext" chrome="sheet" oncancel={() => (w.ui.extView = "target")} />
  {:else}
    <div class="ext">
      <NavigationBar sheet title="FediTap" subtitle={t?.author ? t.author.server : t?.site ?? ""}>
        {#snippet leading()}<Button variant="glass" tone="label" onclick={() => w.requestClose()}>Done</Button>{/snippet}
      </NavigationBar>
      <div class="body">
        {#if !w.signedIn}
          {#if t}<div class="keep"><LinkCard target={t.kind === "post" || t.kind === "profile" || t.kind === "failing" ? { ...t, title: t.url.replace("https://", ""), site: "Link kept" } : t} /></div>{/if}
          <ContentUnavailable icon="person.crop.circle" title="Connect an account first" description="FediTap keeps this link. Connecting happens in the app, which then opens the same link.">
            <Button variant="glassProminent" size="large" icon="arrow.up.forward.app" onclick={() => w.openAppToConnect()}>Connect in FediTap</Button>
          </ContentUnavailable>
        {:else}
          <AccountSwitcher />
          <TargetView
            targetId={w.ui.shareTarget}
            where="ext"
            loading={w.ui.loading}
            problem={w.ui.problem}
            onreply={() => (t?.kind === "profile" ? w.openMention() : w.openReply())}
            onwrite={() => w.openWrite()}
          />
        {/if}
      </div>
      {#if toast}
        <Toast
          text={busyUndo ? "Undoing…" : toast.text}
          tone={toast.tone}
          busy={busyUndo}
          actionLabel={toast.undo ? "Undo" : ""}
          onaction={() => w.undo()}
          bottom="calc(var(--safe-bottom, 0px) + 1em)"
        />
      {/if}
    </div>
  {/if}
  {#if oia}
    <Alert
      style="dialog"
      title={oia.what === "author" ? "Open this account in FediTap?" : "Open in FediTap?"}
      message="The Share card acts on this one link. To browse {oia.what}, FediTap opens the app on it."
      actions={[
        { label: "Open in FediTap", onclick: () => w.openInApp(oia.targetId) },
        { label: "Cancel", role: "cancel", onclick: () => (w.ui.openInApp = null) },
      ]}
      onclose={() => (w.ui.openInApp = null)}
    />
  {/if}
  {#if w.ui.closeEarly}
    <Alert
      title="FediTap will finish this when you open it"
      message="Your post is still sending. If you close now, it is saved and FediTap finishes it the next time you open the app."
      actions={[
        { label: "Keep waiting", role: "cancel", onclick: () => (w.ui.closeEarly = false) },
        { label: "Close", preferred: true, onclick: () => w.commitCloseEarly() },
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
  .keep {
    margin: 0 var(--inset);
    background: var(--cell);
    border-radius: var(--radius-card);
  }
</style>
