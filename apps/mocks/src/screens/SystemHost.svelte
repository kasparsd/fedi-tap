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
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import WebPage from "./WebPage.svelte";

  const w = useWorld();
  const kind = $derived(w.ui.system);
  const actions = [
    { n: "Open in FediTap", s: "Show a link in the app", i: "arrow.up.forward.app" },
    { n: "Like", s: "Like a post as an account", i: "heart" },
    { n: "Repost", s: "Repost a post as an account", i: "repeat" },
    { n: "Bookmark", s: "Bookmark a post (Mastodon API accounts)", i: "bookmark" },
    { n: "Follow", s: "Follow an account", i: "person.badge.plus" },
    { n: "Write a post", s: "Open the composer, optionally with text", i: "square.and.pencil" },
  ];
</script>

<div class="sys">
  {#if kind === "shortcuts-list"}
    <NavigationBar title="FediTap" large>
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left">Apps</Button>{/snippet}
    </NavigationBar>
    <List label="FediTap actions">
      <Section header="Actions" footer="Shortcuts, Siri, Spotlight and the Action button can run these without opening the app.">
        {#each actions as a}
          <Row title={a.n} subtitle={a.s} icon={a.i} iconTint="#007aff" chevron onclick={() => (w.ui.system = "shortcuts-action")} />
        {/each}
      </Section>
    </List>
  {:else if kind === "shortcuts-action"}
    <NavigationBar title="Like a post" sheet={false}>
      {#snippet leading()}<Button variant="glass" tone="label" icon="chevron.left" onclick={() => (w.ui.system = "shortcuts-list")}>Back</Button>{/snippet}
      {#snippet trailing()}<Button variant="glassProminent" icon="bolt" onclick={() => (w.ui.toast = { id: "s", text: `Liked as ${w.full(w.active)}` })}>Run</Button>{/snippet}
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
      {#if w.ui.toast}<p class="res" role="status"><Icon name="checkmark.circle" /> {w.ui.toast.text}</p>{/if}
    </List>
  {:else if kind === "control-gallery"}
    <NavigationBar title="Add a Control" sheet={false}>
      {#snippet trailing()}<Button variant="glass" tone="label">Done</Button>{/snippet}
    </NavigationBar>
    <List label="Controls">
      <Section header="FediTap">
        <div class="ctl">
          <span class="tile"><Icon name="square.and.pencil" size="1.8em" /></span>
          <div><strong>Write a post</strong><span>Opens the FediTap composer</span></div>
          <Button variant="borderedProminent" size="small" onclick={() => (w.ui.toast = { id: "c", text: "Added to Control Center" })}>{w.ui.toast ? "Added" : "Add"}</Button>
        </div>
      </Section>
    </List>
  {:else if kind === "action-button"}
    <NavigationBar title="Action Button" large />
    <List label="Action Button">
      <Section header="Control" footer="Press and hold the Action button to write a post with FediTap.">
        <Row title="Control" subtitle="Write a post · FediTap" icon="hand.tap" iconTint="#ff9500" selected />
        <Row title="Shortcut" subtitle="Choose a shortcut" icon="bolt" iconTint="#ff9f0a" chevron />
        <Row title="Camera" icon="photo" iconTint="#8e8e93" />
      </Section>
    </List>
  {:else if kind === "macservices"}
    <div class="mac"><WebPage targetId="article" /></div>
    <div class="menu" role="menu" aria-label="Services">
      <span class="mi">Look Up “Software that waits…”</span>
      <span class="mi">Translate</span>
      <hr />
      <span class="mi head">Services</span>
      <button class="mi hot" role="menuitem" onclick={() => w.openWriteSelection()}>Write a post with FediTap</button>
    </div>
  {:else if kind === "weblink"}
    <div class="mac"><WebPage targetId="article" /></div>
    <Alert
      title="Open “FediTap”?"
      message="A website wants to open web+fediverse://social.example/@noor/114820345 with FediTap."
      actions={[
        { label: "Cancel", role: "cancel", onclick: () => (w.ui.system = null) },
        { label: "Open FediTap", preferred: true, onclick: () => { w.ui.system = null; w.ui.host = "feditap"; w.ui.app.tab = "open"; w.ui.app.openTarget = "post"; w.ui.shareTarget = "post"; } },
      ]}
    />
  {/if}
</div>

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
  .mac {
    position: absolute;
    inset: 0;
  }
  .menu {
    position: absolute;
    left: 14em;
    top: 9em;
    width: 17em;
    padding: 0.3em;
    border-radius: 0.7em;
    background: var(--glass-strong);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), inset 0 0 0 0.5px var(--glass-edge);
    display: flex;
    flex-direction: column;
    z-index: 20;
  }
  .mi {
    padding: 0.28em 0.8em;
    border: 0;
    background: none;
    text-align: left;
    font: inherit;
    border-radius: 0.35em;
    color: var(--label);
  }
  .mi.head {
    color: var(--label2);
    font-size: 0.85em;
  }
  .mi.hot:hover,
  .mi.hot:focus-visible {
    background: var(--tint);
    color: #fff;
  }
  hr {
    border: 0;
    border-top: 0.5px solid var(--sep);
    margin: 0.25em 0;
  }
</style>
