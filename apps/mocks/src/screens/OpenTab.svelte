<script>
  // Open a link: paste a Fediverse link and react to it in the app, plus Recent: what you posted and did from
  // this device. After sign-in from the Share sheet, it opens on the same link.
  // SwiftUI: NavigationStack { List { TextField + Button ; Section("Recent") } } with NavigationLink to TargetView.
  import { useDevice, useWorld } from "../devices/context.js";
  import RecentList from "./RecentList.svelte";
  import { TARGETS } from "../model/fixtures.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import ContentUnavailable from "../kit/ContentUnavailable.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import TextField from "../kit/TextField.svelte";
  import AccountSwitcher from "./AccountSwitcher.svelte";
  import TargetView from "./TargetView.svelte";

  const w = useWorld();
  const d = useDevice();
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
    <NavigationBar title={TARGETS[open]?.kind === "profile" ? "Profile" : "Link"} subtitle={TARGETS[open]?.url.replace("https://", "")}>
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left" onclick={() => { w.ui.app.openTarget = null; w.ui.toast = null; w.ui.problem = null; }}>Open</Button>{/snippet}
    </NavigationBar>
    <List label="Link">
      <AccountSwitcher />
      <TargetView targetId={open} where="app" loading={w.ui.loading} problem={w.ui.problem} onreply={() => w.openReply("app")} onwrite={() => w.openWrite("app")} />
    </List>
  {:else}
    <NavigationBar title="Open a link" large />
    <List label="Open a link">
      <Section footer="Paste a link to a post or profile. From any other app, use Share, then FediTap.">
        <div class="field">
          <TextField id="paste" label="Link" placeholder="https://social.example/@name/123" inputmode="url" bind:value={w.ui.app.field} onsubmit={openField} />
          <div class="btns">
            <Button variant="bordered" icon="doc.on.clipboard" onclick={() => (w.ui.app.field = TARGETS.post.url)}>Paste</Button>
            <Button variant="borderedProminent" disabled={!w.ui.app.field.trim()} onclick={openField}>Open</Button>
          </div>
        </div>
      </Section>
      {#if d.sizeClass === "compact"}<RecentList />{/if}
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
    display: flex;
    flex-direction: column;
    gap: 0.7em;
    padding: 0.8em 1em;
  }
  .btns {
    display: flex;
    gap: 0.6em;
    justify-content: flex-end;
  }
</style>
