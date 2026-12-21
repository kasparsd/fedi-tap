<script>
  // Settings: defaults (visibility, language), iCloud sync, Share sheet help, Shortcuts, and About.
  // SwiftUI: Form { Section … } with @AppStorage-backed Pickers and Toggle; on the Mac this is the Settings
  // scene (Cmd+,) with the same content in a TabView. No price anywhere: it is a one-time purchase.
  import { useWorld } from "../devices/context.js";
  import { LANGUAGES, REPO_URL, VISIBILITIES, WEB_APP } from "../model/fixtures.js";
  import AppIcon from "../kit/AppIcon.svelte";
  import Button from "../kit/Button.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Picker from "../kit/Picker.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import Toggle from "../kit/Toggle.svelte";

  /** The Mac's Settings window shows one pane at a time (no navigation bar, no pushed screens). */
  /** @type {{ pane?: 'general'|'safari'|'about' }} */
  let { pane } = $props();
  const w = useWorld();
  const mac = $derived(!!pane);
  const route = $derived(pane ? (pane === "general" ? null : pane) : w.ui.app.route);
</script>

<div class="set">
  {#if route === "about"}
    {#if !mac}
    <NavigationBar title="About FediTap">
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left" onclick={() => (w.ui.app.route = null)}>Settings</Button>{/snippet}
    </NavigationBar>
    {/if}
    <List label="About">
      <Section footer="FediTap is a one-time purchase. There are no in-app purchases, subscriptions, ads or tracking. The App Store privacy label is Data Not Collected.">
        <Row title="FediTap" subtitle="Version 1.0 · Open source, MIT licensed">
          {#snippet leading()}<AppIcon size="3em" />{/snippet}
        </Row>
        <Row title="Open source, MIT licensed" subtitle="Read, build and improve it yourself." icon="doc.on.clipboard" iconTint="#8e8e93" />
        <Row title="Source code" value={REPO_URL} icon="link" iconTint="#007aff" chevron onclick={() => {}} />
        <Row title="Free web app" subtitle="Try FediTap in any browser first." value={WEB_APP} icon="globe" iconTint="#34c759" chevron onclick={() => {}} />
      </Section>
      <Section>
        <Row title="Version" value="1.0 (1)" />
        <Row title="Support and feedback" icon="info.circle" iconTint="#ff9500" chevron onclick={() => {}} />
      </Section>
    </List>
  {:else if route === "safari"}
    {#if !mac}
    <NavigationBar title="Safari extension">
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left" onclick={() => (w.ui.app.route = null)}>Settings</Button>{/snippet}
    </NavigationBar>
    {/if}
    <List label="Safari extension">
      <Section header="Detect Fediverse pages" footer="Off by default. When on, Safari asks to let FediTap read pages on all websites. FediTap looks only at the page itself (its Fediverse link and author tag) and never asks your server what you’re reading until you open the popup. The page address and tags are not stored or sent anywhere else.">
        <Row title="Detect Fediverse pages" icon="eye" iconTint="#007aff">
          {#snippet trailing()}<Toggle label="Detect Fediverse pages" checked={w.sxDetect} onchange={(v) => { if (v) w.ui.sx.perm = true; else w.sxDetect = false; }} />{/snippet}
        </Row>
      </Section>
      <Section header="Without detection" footer="FediTap still works from its toolbar button on any page. It reads the page’s address only when you open it.">
        <Row title="Takes over Follow dialogs" subtitle="On other servers: “Follow with FediTap as @mira”. Needs detection." icon="person.badge.plus" iconTint="#34c759" />
      </Section>
    </List>
  {:else if route === "shortcuts"}
    {#if !mac}
    <NavigationBar title="Shortcuts and Siri">
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left" onclick={() => (w.ui.app.route = null)}>Settings</Button>{/snippet}
    </NavigationBar>
    {/if}
    <List label="Shortcuts">
      <Section header="Actions in Shortcuts" footer="Use them in your own shortcuts, with Siri, Spotlight or the Action button.">
        {#each ["Open in FediTap", "Like", "Repost", "Bookmark", "Follow", "Write a post"] as n}
          <Row title={n} icon="bolt" iconTint="#ff9500" />
        {/each}
      </Section>
      <Section header="Controls">
        <Row title="Write a post" subtitle="Add it to Control Center or the Lock Screen." icon="square.and.pencil" iconTint="#007aff" />
      </Section>
    </List>
  {:else}
    {#if !mac}<NavigationBar title="Settings" large />{/if}
    <List label="Settings">
      <Section header="Posting defaults" footer="Used for new posts and replies. You can change them per post.">
        <Picker label="Who can see it" icon="eye" value={w.defaults.visibility} options={VISIBILITIES.map((v) => ({ id: v.id, label: v.label, subtitle: v.hint }))} onchange={(v) => (w.defaults.visibility = v)} />
        <Picker label="Language" icon="globe" value={w.defaults.language} options={LANGUAGES} onchange={(v) => (w.defaults.language = v)} />
      </Section>
      <Section header="Sync" footer="Syncs the list of your accounts (names, servers and avatars) through iCloud. Sign-in never leaves this device.">
        <Row title="Sync accounts with iCloud" icon="icloud" iconTint="#007aff">
          {#snippet trailing()}<Toggle label="Sync accounts with iCloud" bind:checked={w.sync} />{/snippet}
        </Row>
      </Section>
      {#if mac}
        <Section header="Shortcuts and Siri" footer="Use these actions in your own shortcuts, with Siri or Spotlight.">
          <Row title="Actions in Shortcuts" subtitle="Open in FediTap, Like, Repost, Bookmark, Follow, Write a post" icon="bolt" iconTint="#ff9500" />
        </Section>
      {/if}
      <Section header="More">
        <Row title="Turn on in the Share sheet" icon="square.and.arrow.up" iconTint="#007aff" chevron onclick={() => (w.ui.app.onboarding = "enable")} />
        {#if !mac}<Row title="Shortcuts and Siri" icon="bolt" iconTint="#ff9500" chevron onclick={() => (w.ui.app.route = "shortcuts")} />{/if}
        {#if !mac}<Row title="Safari extension" subtitle="Version 1.1" icon="safari" iconTint="#007aff" chevron onclick={() => (w.ui.app.route = "safari")} />{/if}
      </Section>
      {#if !mac}
        <Section>
          <Row title="About FediTap" subtitle="Open source (MIT) · web app · version" icon="info.circle" iconTint="#8e8e93" chevron onclick={() => (w.ui.app.route = "about")} />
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
