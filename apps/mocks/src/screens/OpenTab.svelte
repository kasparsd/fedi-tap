<script>
  // Open a Link: paste a Fediverse link and react to it in the app. After sign-in from the Share sheet it opens on the same
  // link. The title bar holds New Post (and Drafts) and, once a link is open, the account menu and the standard back button.
  // SwiftUI: NavigationStack { List { TextField + Buttons } .navigationTitle("Open a Link") .toolbar { New Post } }
  // with NavigationLink(value:) to TargetView.
  import { useWorld } from "../devices/context.js";
  import { TARGETS } from "../model/fixtures.js";
  import Button from "../kit/Button.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Section from "../kit/Section.svelte";
  import TextField from "../kit/TextField.svelte";
  import AccountSwitcher from "./AccountSwitcher.svelte";
  import ComposeButton from "./ComposeButton.svelte";
  import TargetView from "./TargetView.svelte";

  const w = useWorld();
  const open = $derived(w.ui.app.openTarget);

  function openField() {
    const v = w.ui.app.field.trim();
    const hit = Object.values(TARGETS).find((t) => t.url === v) ?? TARGETS.post;
    w.ui.app.openTarget = hit.id;
    w.ui.shareTarget = hit.id;
    w.loadShared();
  }
</script>

<div class="open">
  {#if open}
    <NavigationBar title={TARGETS[open]?.kind === "profile" ? "Profile" : "Link"} subtitle={TARGETS[open]?.url.replace("https://", "")} onback={() => { w.ui.app.openTarget = null; w.ui.status = null; w.ui.problem = null; }}>
      {#snippet trailing()}<AccountSwitcher />{/snippet}
    </NavigationBar>
    <List label="Link">
      <TargetView targetId={open} where="app" loading={w.ui.loading} problem={w.ui.problem} onreply={() => w.openReply("app")} onwrite={() => w.openWrite("app")} />
    </List>
  {:else}
    <NavigationBar title="Open a Link" large>
      {#snippet trailing()}<ComposeButton />{/snippet}
    </NavigationBar>
    <List label="Open a Link">
      <Section footer="Paste a link to a post or profile. From any other app, use Share, then FediTap.">
        <div class="field">
          <TextField plain id="paste" label="Link" placeholder="https://social.example/@name/123" inputmode="url" bind:value={w.ui.app.field} onsubmit={openField} />
        </div>
      </Section>
      <div class="btns">
        <Button variant="bordered" icon="doc.on.clipboard" onclick={() => (w.ui.app.field = TARGETS.post.url)}>Paste</Button>
        <Button variant="borderedProminent" disabled={!w.ui.app.field.trim()} onclick={openField}>Open</Button>
      </div>
    </List>
  {/if}
</div>

<style>
  .open {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    position: relative;
  }
  .open :global(.list) {
    --list-bottom: 7em;
  }
  .field {
    padding: 0.4em 1em;
    min-height: var(--row-h);
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .btns {
    display: flex;
    gap: 0.6em;
    justify-content: flex-end;
    padding: 0 var(--inset);
  }
</style>
