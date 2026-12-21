<script>
  // The one composer, used for Reply, Write a post with a link, Share photos and the app's Post tab.
  // SwiftUI: NavigationStack { List { … } .toolbar { Cancel / Post } }, TextEditor, PhotosPicker-backed image
  // rows, Picker(.menu) for visibility and language. From row only when posting (a reply comes from one account).
  import { useDevice, useWorld } from "../devices/context.js";
  import { LANGUAGES, TARGETS } from "../model/fixtures.js";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import List from "../kit/List.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Picker from "../kit/Picker.svelte";
  import Progress from "../kit/Progress.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import TextEditor from "../kit/TextEditor.svelte";
  import TextField from "../kit/TextField.svelte";
  import Thumb from "../kit/Thumb.svelte";
  import FromRow from "./FromRow.svelte";
  import LinkCard from "./LinkCard.svelte";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft>, where: 'ext'|'app', chrome?: 'sheet'|'tab', oncancel?: () => void }} */
  let { draft, where, chrome = "sheet", oncancel } = $props();
  const w = useWorld();
  const d = useDevice();
  const keys = $derived(d.sizeClass === "regular");
  const reply = $derived(draft.mode === "reply");
  const lim = $derived(w.strictLimit(draft));
  const vis = $derived(w.visibilityOptions(draft));
  const target = $derived(
    where === "ext" ? w.target(w.ui.shareTarget) : (Object.values(TARGETS).find((t) => draft.link && t.url === draft.link) ?? null),
  );
  const used = $derived(lim.used);
  const over = $derived(used > lim.limit);
  const canPost = $derived((draft.text.trim().length > 0 || draft.images.length > 0) && !over && !draft.sending);
  const title = $derived(reply ? "Reply" : draft.mode === "link" ? "Write a post" : "New post");
  const mentionHere = $derived(draft.mention && !draft.text.includes(draft.mention));
  const sample = ["hills", "sea", "city", "food", "sky"];
  const results = $derived(draft.results);
  const several = $derived(w.fromIds(draft).length > 1);

  function addPhoto() {
    if (draft.images.length >= 4) return;
    const i = draft.images.length + 3;
    draft.images.push({ id: `p${Date.now()}${i}`, hue: (i * 47 + 20) % 360, scene: sample[i % 5], alt: "" });
  }
  /** @param {string} id */
  function removeImage(id) {
    draft.images = draft.images.filter((x) => x.id !== id);
  }
  function addMention() {
    draft.text = `${draft.mention} ${draft.text}`.trim() + " ";
    draft.mention = "";
  }
  function post() {
    if (canPost) {
      w.send(draft, where);
    }
  }
  /** ⌘↩ posts (iPad keyboard and Mac). @param {KeyboardEvent} e */
  function key(e) {
    if (keys && e.metaKey && e.key === "Enter" && !results) {
      e.preventDefault();
      post();
    }
  }
</script>

<svelte:window onkeydown={key} />

<div class="composer">
  <NavigationBar {title} sheet={chrome === "sheet"} large={chrome === "tab"}>
    {#snippet leading()}
      {#if chrome === "sheet"}<Button variant="glass" tone="label" onclick={() => (draft.sending ? w.requestClose() : (oncancel ?? (() => w.closeShare()))())}>Cancel</Button>{/if}
    {/snippet}
    {#snippet trailing()}
      {#if chrome === "tab"}
        <Button variant="glass" tone="label" iconOnly icon="tray" label="Drafts" onclick={() => (w.ui.app.sheet = "drafts")} />
      {/if}
      {#if !results}<Button variant="glassProminent" disabled={!canPost} busy={draft.sending} title={keys ? "Post (⌘↩)" : undefined} onclick={post}>Post{#if keys}<kbd>⌘↩</kbd>{/if}</Button>{/if}
    {/snippet}
  </NavigationBar>

  <List label="Composer">
    {#if results}
      <Section header="Results" footer={results.some((r) => r.state === "failed") ? "Posts that failed stay as a draft for those accounts only." : ""}>
        {#each results as r}
          {@const a = w.account(r.accountId)}
          {#if a}
            <Row title={a.name} subtitle="{w.full(a)} · {r.state === "failed" ? r.message : r.note || (r.state === "posted" ? "Posted" : "Sending…")}">
              {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.2em" />{/snippet}
              {#snippet trailing()}
                {#if r.state === "sending"}<Progress size="1.2em" />
                {:else if r.state === "posted"}<span class="ok"><Icon name="checkmark.circle" /></span><Button variant="plain" size="small">View post</Button>
                {:else}<Button variant="bordered" size="small" icon="arrow.clockwise" onclick={() => w.retry(draft, r.accountId)}>Retry</Button>{/if}
              {/snippet}
            </Row>
          {/if}
        {/each}
      </Section>
      <div class="pad"><Button full variant="borderedProminent" size="large" onclick={() => w.finishResults(draft, where)}>Done</Button></div>
    {:else}
      {#if draft.sending && !results}
        <Section>
          <Row title={draft.stage || "Sending…"} subtitle="Keep this open until it’s done.">
            {#snippet leading()}<Progress size="1.4em" />{/snippet}
          </Row>
        </Section>
      {/if}
      {#if reply}
        <Section>
          <Row title="Replying as {w.full(w.active)}" subtitle="Replies come from one account, the one that can see the post.">
            {#snippet leading()}{#if w.active}<Avatar name={w.active.name} hue={w.active.hue} size="2.2em" />{/if}{/snippet}
          </Row>
          {#if target?.author}
            <Row title={target.author.name} subtitle={target.text}>
              {#snippet leading()}<Icon name="reply" />{/snippet}
            </Row>
          {/if}
        </Section>
      {:else}
        <FromRow {draft} />
      {/if}

      <Section>
        <TextEditor bind:value={draft.text} used={lim.used} limit={lim.limit} counterNote={lim.several ? lim.server : ""} rows={reply ? 4 : 5} placeholder={reply ? "Write your reply" : "What’s on your mind?"} />
        {#if mentionHere}
          <div class="chiprow"><Button variant="bordered" size="small" icon="at" onclick={addMention}>Mention {draft.mention}</Button><span class="hint">The page names this author.</span></div>
        {/if}
        {#if draft.quote}
          <blockquote class="quote">
            <Icon name="text.quote" />
            <span>{draft.quote}</span>
            <Button variant="plain" size="small" iconOnly icon="xmark" label="Remove quote" onclick={() => (draft.quote = "")} />
          </blockquote>
        {/if}
        {#if draft.mode === "link" && target}<LinkCard {target} />{/if}
      </Section>

      {#if draft.images.length || draft.mode === "photos" || (!reply && chrome === "tab")}
        <Section header="Images" footer="Add a description so everyone can follow the picture, including people using a screen reader.">
          {#if draft.imageNotice}
            <div class="notice" role="status"><Icon name="info.circle" /> {draft.imageNotice}</div>
          {/if}
          {#each draft.images as img, i}
            <div class="img">
              <div class="th"><Thumb hue={img.hue} scene={img.scene} label={img.alt || `Image ${i + 1}, no description`} radius="0.55em" /></div>
              <div class="alt"><TextField id="alt{i}" label="Description for image {i + 1}" placeholder="Add a description" bind:value={img.alt} /></div>
              <Button variant="plain" size="small" iconOnly icon="trash" label="Remove image {i + 1}" onclick={() => removeImage(img.id)} />
            </div>
          {/each}
          <Row title={draft.images.length >= 4 ? "4 of 4 images" : "Add photo"} icon="photo" tint disabled={draft.images.length >= 4} onclick={addPhoto} />
        </Section>
      {/if}

      <Section footer={!reply && w.active?.api === "mastodon" ? "Scheduling for servers that support it is planned for a later version." : ""}>
        <Picker label="Who can see it" icon="eye" value={draft.visibility} options={vis.map((v) => ({ id: v.id, label: v.label, subtitle: v.hint }))} onchange={(v) => (draft.visibility = v)} />
        <Picker label="Language" icon="globe" value={draft.language} options={LANGUAGES} onchange={(v) => (draft.language = v)} />
        {#if !reply && w.active?.api === "mastodon"}<Row title="Schedule" icon="clock" value="Later" disabled />{/if}
      </Section>

      {#if draft.error}
        <div class="error" role="alert">
          <Icon name="exclamationmark.triangle" />
          <div><strong>{draft.error.title}</strong><span>{draft.error.message}</span></div>
        </div>
      {/if}
      {#if over}
        <p class="overnote" role="status">{used - lim.limit} characters too many{several ? ` for ${lim.server}` : ""}.</p>
      {/if}
    {/if}
  </List>
</div>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    min-height: 0;
    height: 100%;
  }
  .chiprow {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0 var(--inset) 0.8em;
    flex-wrap: wrap;
  }
  kbd {
    font: inherit;
    font-size: 0.78em;
    font-weight: 400;
    opacity: 0.8;
    letter-spacing: 0.05em;
    margin-left: 0.35em;
  }
  .chiprow :global(.btn) {
    max-width: 100%;
  }
  .hint {
    font-size: 0.8em;
    color: var(--label2);
  }
  .quote {
    margin: 0 1em 0.8em;
    padding: 0.5em 0.7em;
    border-radius: 0.8em;
    background: var(--fill2);
    display: flex;
    align-items: flex-start;
    gap: 0.5em;
    font-size: 0.92em;
  }
  .quote span {
    flex: 1;
    font-style: italic;
  }
  .quote :global(svg) {
    color: var(--label2);
    margin-top: 0.2em;
  }
  .img {
    display: flex;
    align-items: center;
    gap: 0.6em;
    padding: 0.6em 0.8em;
    border-top: 0.5px solid var(--sep);
  }
  .img:first-of-type {
    border-top: 0;
  }
  .th {
    width: 4em;
    height: 4em;
    flex: none;
  }
  .alt {
    flex: 1;
    min-width: 0;
  }
  .notice {
    display: flex;
    gap: 0.5em;
    padding: 0.7em 1em;
    font-size: 0.88em;
    color: var(--orange);
  }
  .error {
    display: flex;
    gap: 0.7em;
    margin: 0 var(--inset) 1em;
    padding: 0.8em 1em;
    border-radius: var(--radius-card);
    background: color-mix(in srgb, var(--red) 12%, var(--cell));
    color: var(--label);
  }
  .error :global(svg) {
    color: var(--red);
    margin-top: 0.15em;
  }
  .error div {
    display: flex;
    flex-direction: column;
    font-size: 0.92em;
  }
  .overnote {
    margin: 0 var(--inset);
    font-size: 0.85em;
    color: var(--red);
  }
  .ok {
    color: var(--green);
    display: inline-flex;
  }
  .pad {
    padding: 0 var(--inset);
  }
</style>
