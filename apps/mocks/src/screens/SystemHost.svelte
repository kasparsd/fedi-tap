<script>
  // System surfaces FediTap plugs into (F13). The app only supplies App Intents and a control; everything
  // drawn here is the system's UI, shown so the flow is clear.
  // SwiftUI / frameworks: AppIntent + AppShortcutsProvider (Shortcuts, Siri, Spotlight, Action button),
  // ControlWidget + ControlWidgetButton (Control Center, Lock Screen, Action button).
  import { useWorld } from "../devices/context.js";
  import Alert from "../kit/Alert.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import List from "../kit/List.svelte";
  import MenuPanel from "../kit/MenuPanel.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import WebPage from "./WebPage.svelte";

  const w = useWorld();
  const kind = $derived(w.ui.system);
  const serviceItems = $derived(
    /** @type {import('../kit/MenuPanel.svelte').MenuItem[]} */ ([
      { label: w.ui.selectedLink ? "Look Up “social.example/@noor/114820345”" : "Look Up “Software that waits…”" },
      { label: "Translate" },
      { label: "Copy" },
      { divider: true },
      {
        label: "Services",
        open: true,
        sub: [
          { label: "Open in FediTap", disabled: !w.ui.selectedLink, hot: !!w.ui.selectedLink, onselect: () => w.openLinkInApp("post") },
          { label: "New Post with FediTap", hot: !w.ui.selectedLink, onselect: () => w.openWriteSelection() },
        ],
      },
    ]),
  );
  const actions = [
    { n: "Open in FediTap", s: "Show a link in the app", i: "arrow.up.forward.app" },
    { n: "Like", s: "Like a post as an account", i: "heart" },
    { n: "Repost", s: "Repost a post as an account", i: "arrow.2.squarepath" },
    { n: "Bookmark", s: "Bookmark a post (on servers that offer it)", i: "bookmark" },
    { n: "Follow", s: "Follow an account", i: "person.badge.plus" },
    { n: "New Post", s: "Open the composer, optionally with text", i: "square.and.pencil" },
  ];
</script>

{#if kind === "macservices"}
  <!-- Selected text in Safari: right-click › Services. The page is Safari's window behind. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="away" onclick={() => (w.ui.system = null)}></div>
  <div class="menu"><MenuPanel inline items={serviceItems} label="Page" onclose={() => (w.ui.system = null)} /></div>
{:else if kind === "weblink"}
  <Alert
    title="Do you want to allow this page to open “FediTap”?"
    message="web+fediverse://social.example/@noor/114820345 is opened with FediTap, which can then act on that post."
    actions={[
      { label: "Allow", preferred: true, onclick: () => { w.ui.system = null; w.ui.host = "feditap"; w.ui.app.tab = "open"; w.ui.app.main = "open"; w.ui.app.openTarget = "post"; w.ui.shareTarget = "post"; } },
      { label: "Cancel", role: "cancel", onclick: () => (w.ui.system = null) },
    ]}
  />
{:else}
<div class="sys">
  {#if kind === "shortcuts-list"}
    <NavigationBar title="FediTap" large>
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left">Apps</Button>{/snippet}
    </NavigationBar>
    <List label="FediTap actions">
      <Section header="Actions" footer="Shortcuts, Siri, Spotlight and the Action button can run these without opening the app.">
        {#each actions as a}
          <Row title={a.n} subtitle={a.s} icon={a.i} chevron onclick={() => (w.ui.system = "shortcuts-action")} />
        {/each}
      </Section>
    </List>
  {:else if kind === "shortcuts-action"}
    <NavigationBar title="Like Post" sheet={false}>
      {#snippet leading()}<Button variant="glass" tone="label" iconOnly icon="chevron.left" label="Back" onclick={() => (w.ui.system = "shortcuts-list")} />{/snippet}
      {#snippet trailing()}<Button variant="glassProminent" icon="bolt" onclick={() => (w.ui.status = { id: "s", text: `Liked as ${w.full(w.active)}` })}>Run</Button>{/snippet}
    </NavigationBar>
    <List label="Shortcut">
      <Section header="Receives">
        <Row title="Links" subtitle="from the Share sheet" icon="link" />
      </Section>
      <Section header="Do">
        <div class="step">
          <span class="si"><Icon name="heart" /></span>
          <div class="st">
            <strong>Like</strong>
            <span>post <em>Shortcut Input</em></span>
            <span>as <em>{w.full(w.active)}</em></span>
          </div>
        </div>
      </Section>
      {#if w.ui.status}<p class="res" role="status"><Icon name="checkmark.circle" /> {w.ui.status.text}</p>{/if}
    </List>
  {:else if kind === "control-gallery"}
    <NavigationBar title="Add a Control" sheet={false}>
      {#snippet trailing()}<Button variant="glass" tone="label">Done</Button>{/snippet}
    </NavigationBar>
    <List label="Controls">
      <Section header="FediTap">
        <div class="ctl">
          <span class="tile"><Icon name="square.and.pencil" size="1.8em" /></span>
          <div><strong>New Post</strong><span>Opens the FediTap composer</span></div>
          <Button variant="borderedProminent" size="small" onclick={() => (w.ui.status = { id: "c", text: "Added to Control Center" })}>{w.ui.status ? "Added" : "Add"}</Button>
        </div>
      </Section>
    </List>
  {:else if kind === "action-button"}
    <NavigationBar title="Action Button" large />
    <List label="Action Button">
      <Section header="Control" footer="Press and hold the Action button to start a new post in FediTap.">
        <Row title="Control" subtitle="New Post · FediTap" icon="hand.tap" iconTint="#ff9500" selected />
        <Row title="Shortcut" subtitle="Choose a shortcut" icon="bolt" iconTint="#ff9f0a" chevron />
        <Row title="Camera" icon="photo" iconTint="#8e8e93" />
      </Section>
    </List>
  {/if}
</div>
{/if}

<style>
  .sys {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-grouped);
  }
  .step {
    display: flex;
    gap: 0.8em;
    padding: 0.9em 1em;
  }
  .si {
    width: 2.2em;
    height: 2.2em;
    border-radius: 0.55em;
    background: var(--red);
    color: #fff;
    display: grid;
    place-items: center;
    flex: none;
  }
  .st {
    min-width: 0;
    overflow-wrap: anywhere;
    display: flex;
    flex-direction: column;
    gap: 0.15em;
  }
  em {
    font-style: normal;
    color: var(--tint);
    background: var(--tint-soft);
    padding: 0.05em 0.5em;
    border-radius: 0.5em;
  }
  .res {
    margin: 0 var(--inset);
    display: flex;
    align-items: center;
    gap: 0.5em;
    color: var(--green);
  }
  .ctl {
    display: flex;
    align-items: center;
    gap: 0.9em;
    padding: 0.9em 1em;
  }
  .ctl div {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .ctl span:not(.tile) {
    font-size: 0.85em;
    color: var(--label2);
  }
  .tile {
    width: 3.6em;
    height: 3.6em;
    border-radius: 1.1em;
    background: var(--tint);
    color: #fff;
    display: grid;
    place-items: center;
  }
  .away {
    position: absolute;
    inset: 0;
    z-index: 19;
  }
  .menu {
    position: absolute;
    left: 14em;
    top: 9em;
    min-width: 16em;
    width: max-content;
    padding: 0.3em;
    border-radius: 0.7em;
    background: var(--menu);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px var(--glass-edge);
    display: flex;
    flex-direction: column;
    z-index: 20;
  }
  .menu :global(.panel) {
    padding: 0;
    background: none;
    box-shadow: none;
    backdrop-filter: none;
  }
</style>
