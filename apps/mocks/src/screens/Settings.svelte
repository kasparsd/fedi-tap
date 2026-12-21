<script>
  // Settings: Accounts, posting defaults, iCloud sync, the Share sheet and Safari, Shortcuts, Help and About. On iPhone it is the
  // third tab, on iPad the last sidebar item; Accounts and the sub-pages are pushed with a standard back button. On the Mac
  // this is the content of the Settings window's panes (General, Safari, About; Accounts has its own pane).
  // SwiftUI: Form { Section … } with @AppStorage-backed Pickers and Toggle inside a NavigationStack; on the Mac the Settings
  // scene (⌘,) with a TabView of the same content. No price anywhere: it is a one-time purchase. Row icons are plain
  // tinted symbols (colour only where it means something).
  import { useWorld } from "../devices/context.js";
  import { LANGUAGES, REPO_URL, VISIBILITIES, WEB_APP } from "../model/fixtures.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Picker from "../kit/Picker.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Toggle from "../kit/Toggle.svelte";
  import AccountDetail from "./AccountDetail.svelte";
  import Accounts from "./Accounts.svelte";

  /** The Mac's Settings window shows one pane at a time (no navigation bar, no pushed screens). */
  /** @type {{ pane?: 'general'|'safari'|'about' }} */
  let { pane } = $props();
  const w = useWorld();
  const mac = $derived(!!pane);
  const route = $derived(pane ? (pane === "general" ? null : pane) : w.ui.app.route);
  const back = () => (w.ui.app.route = null);
</script>

<div class="set">
  {#if route === "accounts"}<Accounts />
  {:else if route === "account"}<AccountDetail />
  {:else if route === "about"}
    {#if !mac}<NavigationBar title="About FediTap" onback={back} />{/if}
    <List label="About">
      <Section footer="FediTap is a one-time purchase. There are no in-app purchases, subscriptions, ads or tracking. The App Store privacy label is Data Not Collected.">
        <Row title="FediTap" subtitle="Version 1.0 (1)">
          {#snippet leading()}<AppIcon size="3em" />{/snippet}
        </Row>
      </Section>
      <Section>
        <Row title="Open Source" subtitle="MIT licensed. Read, build and improve it yourself." icon="doc.on.clipboard" />
        <Row title="Source Code" value={REPO_URL} icon="link" chevron onclick={() => {}} />
        <Row title="Free Web App" value={WEB_APP} icon="globe" chevron onclick={() => {}} />
        <Row title="Support and Feedback" icon="info.circle" chevron onclick={() => {}} />
      </Section>
    </List>
  {:else if route === "safari"}
    {#if !mac}<NavigationBar title="Safari Extension" onback={back} />{/if}
    <List label="Safari extension">
      <Section header="Detect Posts on Pages" footer="Off by default. When on, Safari asks to let FediTap read pages on all websites. FediTap looks only at the page itself (its links to a Fediverse or Bluesky post, and its author tag) and never asks your server what you’re reading until you open the popup. The page address and tags are not stored or sent anywhere else.">
        <Row title="Detect Posts on Pages" icon="eye">
          {#snippet trailing()}<Toggle label="Detect Posts on Pages" checked={w.sxDetect} onchange={(v) => { if (v) w.ui.sx.perm = true; else w.sxDetect = false; }} />{/snippet}
        </Row>
      </Section>
      <Section header="Without Detection" footer="FediTap still works from its toolbar button on any page. It reads the page’s address only when you open it.">
        <Row title="Takes Over Follow Dialogs" subtitle="On other servers’ Follow pages: “Follow with FediTap…”. Needs detection." icon="person.badge.plus" />
      </Section>
    </List>
  {:else if route === "shortcuts"}
    {#if !mac}<NavigationBar title="Shortcuts and Siri" onback={back} />{/if}
    <List label="Shortcuts">
      <Section header="Actions in Shortcuts" footer="Use them in your own shortcuts, with Siri, Spotlight or the Action button.">
        {#each ["Open in FediTap", "Like", "Repost", "Bookmark", "Follow", "New Post"] as n}
          <Row title={n} icon="bolt" />
        {/each}
      </Section>
      <Section header="Controls">
        <Row title="New Post" subtitle="Add it to Control Center or the Lock Screen." icon="square.and.pencil" />
      </Section>
    </List>
  {:else}
    {#if !mac}<NavigationBar title="Settings" large />{/if}
    <List label="Settings">
      {#if !mac}
        <Section>
          <Row title="Accounts" icon="person.crop.circle" value={String(w.accounts.length)} chevron onclick={() => (w.ui.app.route = "accounts")} />
        </Section>
      {/if}
      <Section header="Posting Defaults" footer="Used for new posts and replies. You can change them per post.">
        <Picker label="Who Can See It" icon="eye" value={w.defaults.visibility} options={VISIBILITIES.map((v) => ({ id: v.id, label: v.label, subtitle: v.hint }))} onchange={(v) => (w.defaults.visibility = v)} />
        <Picker label="Language" icon="globe" value={w.defaults.language} options={LANGUAGES} onchange={(v) => (w.defaults.language = v)} />
      </Section>
      <Section header="Sync" footer="Syncs the list of your accounts (names, servers and avatars) through iCloud. Sign-in never leaves this device.">
        <Row title="Sync Accounts with iCloud" icon="icloud">
          {#snippet trailing()}<Toggle label="Sync Accounts with iCloud" bind:checked={w.sync} />{/snippet}
        </Row>
      </Section>
      {#if mac}
        <Section header="Shortcuts and Siri" footer="Use these actions in your own shortcuts, with Siri or Spotlight.">
          <Row title="Actions in Shortcuts" subtitle="Open in FediTap, Like, Repost, Bookmark, Follow, New Post" icon="bolt" />
        </Section>
      {:else}
        <Section header="Share Sheet and Safari">
          <Row title="Safari Extension" value="1.1" icon="safari" chevron onclick={() => (w.ui.app.route = "safari")} />
          <Row title="Shortcuts and Siri" icon="bolt" chevron onclick={() => (w.ui.app.route = "shortcuts")} />
        </Section>
      {/if}
      <Section header="Help">
        <Row title="Set Up the Share Sheet" icon="square.and.arrow.up" chevron onclick={() => (w.ui.app.onboarding = "enable")} />
      </Section>
      {#if !mac}
        <Section>
          <Row title="About FediTap" icon="info.circle" chevron onclick={() => (w.ui.app.route = "about")} />
        </Section>
      {/if}
    </List>
  {/if}
</div>

<style>
  .set {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .set :global(.list) {
    --list-bottom: 6em;
  }
</style>
