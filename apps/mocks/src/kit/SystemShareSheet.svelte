<script>
  // The system share sheet. SwiftUI: ShareLink(item:) / UIActivityViewController (UIKit) — it is drawn by
  // the system, so FediTap only supplies the extension that appears in the app row.
  // iPhone: a sheet with detents. iPad: a popover from the Share button. Mac: the Share menu.
  import { useDevice } from "../devices/context.js";
  import AppIcon from "./AppIcon.svelte";
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import Mark from "./Mark.svelte";
  import Sheet from "./Sheet.svelte";
  import Thumb from "./Thumb.svelte";

  /** @type {{ title: string, subtitle: string, kind?: 'link'|'photos'|'text', onchoose: () => void, onclose?: () => void, count?: number }} */
  let { title, subtitle, kind = "link", onchoose, onclose, count = 1 } = $props();
  const d = useDevice();

  const apps = [
    { n: "AirDrop", c: "#2a8bf2", i: "square.and.arrow.up" },
    { n: "Messages", c: "#34c759", i: "at" },
    { n: "Mail", c: "#1c8bff", i: "tray" },
    { n: "Notes", c: "#ffcc00", i: "square.and.pencil" },
  ];
  const macApps = [
    { n: "Mail", c: "#1c8bff", i: "tray" },
    { n: "Messages", c: "#34c759", i: "at" },
    { n: "Notes", c: "#ffcc00", i: "square.and.pencil" },
    { n: "Reminders", c: "#ff6a3d", i: "list.bullet" },
  ];
  const actions = $derived(
    kind === "photos"
      ? [["Copy Photos", "doc.on.doc"], ["Save to Files", "tray"], ["Duplicate", "plus.square"], ["Hide", "eye"], ["Add to Album", "photo.on.rectangle"]]
      : [["Copy", "doc.on.doc"], ["Add to Reading List", "book"], ["Add Bookmark", "bookmark"], ["Find on Page", "magnifyingglass"], ["Add to Home Screen", "plus.square"], ["Edit Actions…", "ellipsis"]],
  );
</script>

{#snippet body()}
  <div class="share">
    <div class="head">
      <div class="thumb" aria-hidden="true">{#if kind === "photos"}<Thumb hue={205} scene="hills" radius="0.7em" />{:else}<Mark size="1.4em" />{/if}</div>
      <div class="t">
        <strong>{title}</strong>
        <span>{subtitle}</span>
      </div>
      <Button variant="glass" iconOnly icon="xmark" label="Close" tone="label" onclick={onclose} />
    </div>
    <div class="apps" role="list" aria-label="Share with">
      <div class="app" role="listitem">
        <button class="ft" onclick={onchoose} aria-label="FediTap">
          <span class="tile feditap"><AppIcon size="3.4em" /></span>
          <span class="n">FediTap</span>
        </button>
      </div>
      {#each apps as a}
        <div class="app" role="listitem">
          <span class="ft"><span class="tile" style:background={a.c}><Icon name={a.i} size="1.5em" /></span><span class="n">{a.n}</span></span>
        </div>
      {/each}
    </div>
    <ul class="actions">
      {#each actions as a}
        <li><span>{a[0]}</span><Icon name={a[1]} /></li>
      {/each}
    </ul>
    {#if kind === "photos"}<p class="meta">{count} {count === 1 ? "photo" : "photos"} selected</p>{/if}
  </div>
{/snippet}

{#snippet macmenu()}
  <div class="macmenu" role="menu" aria-label="Share">
    {#each macApps as a}
      <span class="mi" role="menuitem"><span class="mt" style:background={a.c}><Icon name={a.i} size="0.95em" /></span>{a.n}</span>
    {/each}
    <button class="mi hot" role="menuitem" onclick={onchoose}><span class="mt app"><AppIcon size="1.6em" radius="24%" /></span>FediTap</button>
    <hr />
    <span class="mi" role="menuitem"><span class="mt none"></span>Edit Extensions…</span>
  </div>
{/snippet}

{#if d.idiom === "mac"}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="catch" onclick={onclose}></div>
  <div class="pop mac">{@render macmenu()}</div>
{:else if d.sizeClass === "regular"}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="catch" onclick={onclose}></div>
  <div class="pop">{@render body()}</div>
{:else}
  <Sheet detent="fit" label="Share" {onclose}>{@render body()}</Sheet>
{/if}

<style>
  .share {
    display: flex;
    flex-direction: column;
    gap: 1em;
    padding: 1.4em 0 0;
    overflow: auto;
    min-height: 0;
  }
  .head {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.8em;
    padding: 0 var(--inset);
  }
  .thumb {
    width: 2.8em;
    height: 2.8em;
    border-radius: 0.7em;
    background: var(--fill);
    display: grid;
    place-items: center;
    font-size: 1.1em;
  }
  .t {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .t strong {
    font-size: 0.95em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .t span {
    font-size: 0.8em;
    color: var(--label2);
  }
  .apps {
    flex: none;
    display: flex;
    gap: 0.9em;
    padding: 0 var(--inset);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .app {
    flex: none;
  }
  .ft {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35em;
    width: 4.4em;
    border: 0;
    background: transparent;
    font: inherit;
  }
  .tile {
    width: 3.4em;
    height: 3.4em;
    border-radius: 0.95em;
    display: grid;
    place-items: center;
    color: #fff;
  }
  .tile.feditap {
    background: none;
    border-radius: 22.5%;
  }
  .n {
    font-size: 0.72em;
    color: var(--label);
  }
  .actions {
    list-style: none;
    margin: 0 var(--inset);
    padding: 0;
    border-radius: var(--radius-card);
    background: var(--cell);
  }
  .actions li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.8em 1em;
    border-top: 0.5px solid var(--sep);
    color: var(--label);
  }
  .actions li:first-child {
    border-top: 0;
  }
  .actions li :global(svg) {
    color: var(--label3);
  }
  .meta {
    margin: 0;
    text-align: center;
    font-size: 0.8em;
    color: var(--label2);
    padding-bottom: 1em;
  }
  .catch {
    position: absolute;
    inset: 0;
    z-index: 38;
  }
  .pop {
    position: absolute;
    z-index: 40;
    top: 4.2em;
    right: 1.4em;
    width: 24em;
    max-height: calc(100% - 6em);
    overflow: hidden;
    border-radius: 1.6em;
    background: var(--sheet);
    box-shadow: 0 16px 50px rgba(0, 0, 0, 0.35), inset 0 0 0 0.5px var(--glass-edge);
    padding-bottom: 1em;
  }
  .pop.mac {
    top: 3.5em;
    right: 4.6em;
    width: 14em;
    padding: 0.3em;
    border-radius: 0.8em;
    background: var(--menu);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
  }
  .macmenu {
    display: flex;
    flex-direction: column;
  }
  .mi {
    display: flex;
    align-items: center;
    gap: 0.6em;
    min-height: 2.1em;
    padding: 0.15em 0.6em;
    border: 0;
    background: transparent;
    border-radius: 0.35em;
    text-align: left;
    font: inherit;
    color: var(--label);
  }
  .mi:hover,
  .mi:focus-visible {
    background: var(--tint);
    color: #fff;
  }
  .mt {
    width: 1.6em;
    height: 1.6em;
    border-radius: 0.4em;
    display: grid;
    place-items: center;
    color: #fff;
    flex: none;
  }
  .mt.app {
    background: none;
  }
  .mt.none {
    background: none;
  }
  hr {
    border: 0;
    border-top: 0.5px solid var(--sep);
    margin: 0.3em 0;
  }
</style>
