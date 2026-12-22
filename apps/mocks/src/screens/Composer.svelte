<script>
  // The one composer, used for Reply, Mention, Write a Post with a link, Share photos and New Post in the app.
  // The editor first, the secondary controls (photos, who can see it, language, the characters left) in the bar above
  // the keyboard, which iPhone always shows while composing (so it is drawn). On iPad and the Mac the same bar sits at the
  // bottom of the sheet. Cancel (leading) and Post (trailing, the one prominent button) are in the navigation bar, where the
  // system puts them, as in Mail and Messages: the owner would rather have them near the keyboard but chose the convention
  // over the reach (Esc and ⌘↩ on iPad and the Mac, shown on the buttons). On the result list Done takes Post's place. A
  // reply or mention shows the post or profile it is about, as the same card as in the Share card, and says "Replying as …"
  // in the footer under the text. What the composer has to say (can't-do notes, "always public", too long, a failed post)
  // are SectionFooters under the text, never boxes. Cancel with text asks: Delete Draft / Save Draft.
  // With the keyboard up, a reply starts with the post card fully visible; the list scrolls only when the text grows.
  // SwiftUI: NavigationStack { List { … } .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Cancel", role: .cancel) }
  // ToolbarItem(placement: .confirmationAction) { Button("Post") } } } (.confirmationAction is prominent on iOS 26;
  // .keyboardShortcut(.cancelAction) / .defaultAction on iPad and Mac) with ToolbarItemGroup(placement: .keyboard) { PhotosPicker;
  // Menu { Picker("Who Can See It") }; Menu { Picker("Language") }; Spacer(); Text(remaining) }, TextEditor inside a
  // Section(footer:), ScrollViewReader to keep the caret visible, and .confirmationDialog on Cancel. From and Description are pushed screens.
  import { useDevice, useWorld } from "../devices/context.js";
  import { LANGUAGES, TARGETS, VISIBILITIES } from "../model/fixtures.js";
  import Alert from "../kit/Alert.svelte";
  import Avatar from "../kit/Avatar.svelte";
  import Button from "../kit/Button.svelte";
  import Icon from "../kit/Icon.svelte";
  import Keyboard from "../kit/Keyboard.svelte";
  import List from "../kit/List.svelte";
  import Menu from "../kit/Menu.svelte";
  import NavigationBar from "../kit/NavigationBar.svelte";
  import Progress from "../kit/Progress.svelte";
  import PostCard from "./PostCard.svelte";
  import ProfileCard from "./ProfileCard.svelte";
  import Row from "../kit/Row.svelte";
  import Section from "../kit/Section.svelte";
  import SectionFooter from "../kit/SectionFooter.svelte";
  import TextEditor from "../kit/TextEditor.svelte";
  import Thumb from "../kit/Thumb.svelte";
  import FromPage from "./FromPage.svelte";
  import FromRow from "./FromRow.svelte";
  import ImageDescription from "./ImageDescription.svelte";
  import LinkCard from "./LinkCard.svelte";

  /** @type {{ draft: ReturnType<typeof import('../model/world.svelte.js').emptyDraft>, where: 'ext'|'app', oncancel?: () => void }} */
  let { draft, where, oncancel } = $props();
  const w = useWorld();
  const d = useDevice();
  const keys = $derived(d.sizeClass === "regular");
  /** The on-screen keyboard exists on iPhone only; iPad and Mac compose with a hardware keyboard in the mocks. */
  const keyboard = $derived(d.device === "iphone");
  const reply = $derived(draft.mode === "reply");
  const lim = $derived(w.strictLimit(draft));
  const vis = $derived(w.visibilityOptions(draft));
  const target = $derived(
    where === "ext" ? w.target(w.ui.shareTarget) : (Object.values(TARGETS).find((t) => draft.link && t.url === draft.link) ?? null),
  );
  /** The list scrolls only when the text grows (UIKit keeps the caret visible); it never starts scrolled, so a reply opens with the post card fully visible. */
  let root = $state(/** @type {HTMLElement|null} */ (null));
  let before = -1;
  $effect(() => {
    const n = draft.text.length;
    const was = before;
    before = n;
    if (was >= 0 && n > was) root?.querySelector("textarea")?.scrollIntoView({ block: "nearest" });
  });
  /** What a reply or mention is about: the same card as above the account cards. */
  const about = $derived(draft.about ? w.target(draft.about) : null);
  const left = $derived(lim.limit - lim.used);
  const textFooter = $derived([
    ...(reply || about ? [`${reply ? "Replying" : "Posting"} as ${w.fromAccounts(draft).map((a) => w.full(a)).join(", ")}.`] : []),
    ...w.gaps(draft).map((g) => g.text),
  ]);
  const over = $derived(left < 0);
  const canPost = $derived((draft.text.trim().length > 0 || draft.images.length > 0) && !over && !draft.sending);
  const title = $derived(reply ? "Reply" : draft.mode === "link" ? "Write a Post" : "New Post");
  const mentionHere = $derived(draft.mention && !draft.text.includes(draft.mention));
  const sample = ["hills", "sea", "city", "food", "sky"];
  const results = $derived(draft.results);
  const settled = $derived(!!results && results.every((r) => r.state !== "sending"));
  const several = $derived(w.fromIds(draft).length > 1);
  const visIcon = { public: "globe.americas", unlisted: "lock.open", followers: "lock", direct: "at" };
  const missingAlt = $derived(draft.images.some((i) => !i.alt.trim()));
  const recent = ["en", "lv", "de"];
  const langItems = $derived([
    ...LANGUAGES.filter((l) => recent.includes(l.id)).map((l) => ({ label: l.label, checked: l.id === draft.language, onselect: () => (draft.language = l.id) })),
    { divider: true },
    { label: "More Languages…", sub: LANGUAGES.filter((l) => !recent.includes(l.id)).map((l) => ({ label: l.label, checked: l.id === draft.language, onselect: () => (draft.language = l.id) })) },
  ]);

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
    if (canPost) w.send(draft, where);
  }
  function close() {
    w.ui.discard = false;
    if (draft.sending) w.requestClose();
    else (oncancel ?? (() => w.closeShare()))();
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

{#snippet overFooter()}
  <p class="overnote" role="status"><span class="over-n">{-left}</span> over the limit</p>
{/snippet}

<div class="composer" bind:this={root}>
  {#if w.ui.fromOpen}
    <FromPage {draft} />
  {:else if w.ui.alt !== null && draft.images[w.ui.alt]}
    <ImageDescription {draft} index={w.ui.alt} {keyboard} />
  {:else}
    <NavigationBar {title} sheet>
      {#snippet leading()}
        {#if !results}<Button variant="glass" tone="label" title={keys ? "Cancel (esc)" : undefined} onclick={() => w.cancelCompose(draft, close)}>Cancel{#if keys}<kbd>esc</kbd>{/if}</Button>{/if}
      {/snippet}
      {#snippet trailing()}
        {#if results}
          <Button variant="glassProminent" disabled={!settled} onclick={() => w.finishResults(draft, where)}>Done</Button>
        {:else}
          <Button variant="glassProminent" disabled={!canPost} busy={draft.sending} title={keys ? "Post (⌘↩)" : undefined} onclick={post}>Post{#if keys}<kbd>⌘↩</kbd>{/if}</Button>
        {/if}
      {/snippet}
    </NavigationBar>

    <List label="Composer">
      {#if results}
        <Section header="Results" footer={results.some((r) => r.state === "failed") ? "Posts that failed stay as a draft for those accounts only." : ""}>
          {#each results as r}
            {@const a = w.account(r.accountId)}
            {#if a}
              <Row title={a.name} subtitle="{w.full(a)} · {r.state === 'failed' ? r.message : r.note || (r.state === 'posted' ? 'Posted' : 'Sending…')}">
                {#snippet leading()}<Avatar name={a.name} hue={a.hue} size="2.2em" />{/snippet}
                {#snippet trailing()}
                  {#if r.state === "sending"}<Progress size="1.2em" />
                  {:else if r.state === "posted"}<span class="ok"><Icon name="checkmark.circle" /></span>
                  {:else}<Button variant="plain" onclick={() => w.retry(draft, r.accountId)}>Try Again</Button>{/if}
                {/snippet}
              </Row>
            {/if}
          {/each}
        </Section>
      {:else}
        {#if draft.sending}
          <Section>
            <Row title={draft.stage || "Sending…"} subtitle="Keep this open until it’s done.">
              {#snippet leading()}<Progress size="1.4em" />{/snippet}
            </Row>
          </Section>
        {/if}
        {#if about?.kind === "post"}
          <div class="about"><PostCard target={about} plain /></div>
        {:else if about?.kind === "profile"}
          <div class="about"><ProfileCard target={about} compact /></div>
        {/if}
        {#if !reply && w.here.length > 1 && !about}
          <FromRow {draft} />
        {/if}
        <Section footer={textFooter} error={draft.error ? draft.error.message : ""} footerContent={over ? overFooter : undefined}>
          <TextEditor bind:value={draft.text} rows={keyboard ? 4 : 6} placeholder={reply ? "Write your reply" : "What’s on your mind?"} />
          {#if mentionHere}
            <div class="chiprow"><Button variant="bordered" size="small" icon="at" onclick={addMention}>Mention {draft.mention}</Button></div>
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

        {#if draft.images.length}
          <div class="attach"><div class="strip" role="list" aria-label="Pictures">
            {#each draft.images as img, i}
              <div class="att" role="listitem">
                <div class="th"><Thumb hue={img.hue} scene={img.scene} label={img.alt || `Picture ${i + 1}, no description`} radius="0.7em" /></div>
                <button class="alt" class:has={!!img.alt.trim()} aria-label={img.alt.trim() ? `Edit description of picture ${i + 1}` : `Add description to picture ${i + 1}`} onclick={() => (w.ui.alt = i)}>ALT</button>
                <button class="rm" aria-label="Remove picture {i + 1}" onclick={() => removeImage(img.id)}><Icon name="xmark.circle.fill" size="1.5em" /></button>
              </div>
            {/each}
          </div>
          <SectionFooter lines={[draft.imageNotice, missingAlt ? "Descriptions help everyone follow a picture, including people who use a screen reader." : ""].filter(Boolean)} />
          </div>
        {/if}

      {/if}
    </List>

    {#if !results}
      <div class="bar" role="toolbar" aria-label="Post options">
        <Button variant="plain" iconOnly icon="photo" label="Add Photo" disabled={draft.images.length >= 4} onclick={addPhoto} />
        {#if vis.length > 1}
        <Menu label="Who Can See It" up align="start" items={vis.map((v) => ({ label: v.label, subtitle: v.hint, icon: visIcon[/** @type {keyof typeof visIcon} */ (v.id)], checked: v.id === draft.visibility, onselect: () => (draft.visibility = v.id) }))}>
          {#snippet trigger({ toggle, open })}
            <button class="chip" aria-haspopup="menu" aria-expanded={open} aria-label="Who can see it: {w.visibilityLabel(draft.visibility)}" onclick={toggle}>
              <Icon name={visIcon[/** @type {keyof typeof visIcon} */ (draft.visibility)] ?? "globe.americas"} size="1.05em" />
              <span>{w.visibilityLabel(draft.visibility)}</span>
            </button>
          {/snippet}
        </Menu>
        {/if}
        <Menu label="Language" up align="start" items={langItems}>
          {#snippet trigger({ toggle, open })}
            <button class="chip" aria-haspopup="menu" aria-expanded={open} aria-label="Language: {w.languageLabel(draft.language)}" onclick={toggle}>
              <Icon name="character.bubble" size="1.05em" />
              <span>{draft.language.toUpperCase()}</span>
            </button>
          {/snippet}
        </Menu>
        <span class="count" class:over class:near={left >= 0 && left < 20} role="status" aria-label="{left < 0 ? `${-left} characters over` : `${left} characters left`}{lim.several ? ` on ${lim.server}` : ''}">{#if lim.several}{lim.used} of {lim.limit}, {lim.server}{:else}{left}{/if}</span>
      </div>
    {/if}
    {#if keyboard && !results && !draft.sending}<Keyboard />{/if}
    {#if w.ui.discard}
      <Alert
        style="dialog"
        title=""
        actions={[
          { label: "Delete Draft", role: "destructive", onclick: () => { draft.text = ""; draft.images = []; close(); } },
          { label: "Save Draft", onclick: () => { w.saveDraft(draft); close(); } },
          { label: "Cancel", role: "cancel", onclick: () => (w.ui.discard = false) },
        ]}
        onclose={() => (w.ui.discard = false)}
      />
    {/if}
  {/if}
</div>

<style>
  .composer {
    display: flex;
    flex-direction: column;
    min-height: 0;
    height: 100%;
    position: relative;
  }
  .composer :global(.list) {
    --list-bottom: 1em;
  }
  .about {
    margin-bottom: var(--section-gap);
  }
  .attach {
    margin-bottom: var(--section-gap);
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
  .strip {
    display: flex;
    gap: 0.6em;
    overflow-x: auto;
    padding: 0.3em var(--inset) 0;
  }
  .att {
    position: relative;
    flex: none;
    width: 6.4em;
    height: 6.4em;
  }
  .th {
    width: 100%;
    height: 100%;
  }
  .alt {
    position: absolute;
    left: 0.4em;
    bottom: 0.4em;
    min-height: 1.5em;
    padding: 0 0.5em;
    border: 0;
    border-radius: 0.5em;
    background: var(--gray);
    color: var(--on-tint);
    font-size: 0.7em;
    font-weight: 700;
    letter-spacing: 0.03em;
  }
  .alt.has {
    background: var(--tint);
  }
  .rm {
    position: absolute;
    top: -0.35em;
    right: -0.35em;
    width: 2.75em;
    height: 2.75em;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--label2);
    display: grid;
    place-items: start end;
  }
  .ok {
    color: var(--tint);
    display: inline-flex;
  }
  /* The accessory bar above the keyboard (or at the bottom of the sheet): controls for this post, a glass strip. */
  .bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 0.4em;
    padding: 0.3em 0.7em;
    border-top: 0.5px solid var(--sep);
    background: var(--sheet);
    position: relative;
    z-index: 5;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    min-height: 2.4em;
    padding: 0 0.7em;
    border: 0;
    border-radius: 2em;
    background: transparent;
    font-size: var(--t-subhead, 0.88em);
    color: var(--tint);
    font-weight: 500;
  }
  .count {
    margin-left: auto;
    padding-right: 0.5em;
    font-size: var(--t-subhead, 0.88em);
    color: var(--label2);
    font-variant-numeric: tabular-nums;
  }
  .count.near {
    color: var(--label);
  }
  .count.over {
    color: var(--label);
    font-weight: 600;
  }
  /* The footer under the text: secondary like every footer; only the number is red once over the limit. */
  .overnote {
    margin: 0;
  }
  .over-n {
    color: var(--red);
    font-variant-numeric: tabular-nums;
  }
</style>
