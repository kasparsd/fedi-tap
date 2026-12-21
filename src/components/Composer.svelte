<script>
  // A reply opens under the account's row it was started from (`mode="reply"`) and is written for that
  // account alone; the Post tab (`mode="post"`) is one draft for every connected account. With one account
  // it is one writing box holding the words, the images and the bar with Add images and the length. With
  // several, each account has its own box (and its own length) showing the same words, which follow along
  // as any of them is typed in; an account can write separately, or name the handles in the words differently.
  // The images, who can see it and the language are shared. It is part of the page, not a sheet, so what is
  // above it stays in view and in reach.
  import { tick } from "svelte";
  import { initials } from "../lib/accounts.js";
  import { can } from "../lib/backend.js";
  import { languageOptions, leadsWithMention, megabytes, pastedImages, toggleMention } from "../lib/compose.js";
  import {
    addImages,
    app,
    canAttachImages,
    characters,
    closeReply,
    describeImage,
    discardDraft,
    hasOwnChanges,
    draftReady,
    imageCountOf,
    isBusy,
    maxImages,
    mentionHandle,
    mentionNote,
    mentionRows,
    openFinder,
    onComposeInput,
    accountIssues,
    accountOver,
    overAccounts,
    overLimit,
    oversize,
    postRow,
    postText,
    profileComposer,
    removeImage,
    sendCompose,
    separateText,
    setAccountText,
    setLanguage,
    setPostAccount,
    syncText,
    setSwap,
    setVisibility,
    shrinkImage,
    visibilityChoices,
    visibilityNote,
    visibilityOf,
  } from "../state.svelte.js";
  import AccountName from "./AccountName.svelte";
  import ActionIcon from "./ActionIcon.svelte";
  import Avatar from "./Avatar.svelte";
  import BusyLabel from "./BusyLabel.svelte";
  import ImageThumb from "./ImageThumb.svelte";
  import Messages from "./Messages.svelte";

  let { mode } = $props();
  const contextual = $derived(mode === "reply");
  const reply = $derived(contextual && !profileComposer(mode));
  const draft = $derived(app.drafts[mode]);
  const mention = $derived(mentionHandle(mode));
  const mentionHint = $derived(mentionNote(mode));
  const images = $derived(draft.images);
  const takesImages = $derived(canAttachImages(mode));
  const full = $derived(takesImages && images.length >= maxImages(mode));
  // The Post tab names the accounts only when there is a choice to make.
  const several = $derived(mode === "post" && app.accounts.length > 1);
  const letters = $derived(initials(app.accounts.map((account) => account.handle)));
  // Against the server's limit where it states one, else just how long the words are.
  const count = $derived(characters(mode));
  const over = $derived(count.max ? count.used > count.max : false);
  const length = $derived.by(() => {
    if (!count.max) return `${count.used} ${count.used === 1 ? "character" : "characters"}`;
    return over ? `${count.used - count.max} over the limit of ${count.max}.` : `${count.used} of ${count.max}`;
  });
  // Where the API takes no images that is always said; otherwise, what last happened to them.
  const note = $derived(
    takesImages
      ? app.imageNotes[mode]
      : { text: mode === "post" && several ? "No account this post goes to has image upload." : "This server has no image upload.", unseen: false },
  );
  const visibilityHint = $derived(visibilityNote(mode));
  const languages = languageOptions(navigator.language);
  let picker = $state();
  // The account being asked whether to drop its own words and join the sync again.
  let rejoining = $state(null);
  const takesImagesFor = (account) => can(account, "images");
  const anyOver = $derived(several && overLimit("post"));
  const overList = $derived(several ? overAccounts("post") : []);
  const lengthOf = (account) => {
    const own = characters("post", account);
    if (!own.max) return `${own.used} ${own.used === 1 ? "character" : "characters"}`;
    return own.used > own.max ? `${own.used - own.max} over the limit of ${own.max}.` : `${own.used} of ${own.max}`;
  };

  // Discarding a restored draft asks first, in the same card: the words can't be brought back.
  const restored = $derived(app.restored[mode]);
  let confirming = $state(false);
  $effect(() => {
    if (!restored) confirming = false;
  });

  async function ask(question) {
    confirming = question;
    await tick();
    document.getElementById(question ? `${mode}-keep` : `${mode}-discard`)?.focus();
  }

  function pick() {
    if (!full) picker.click();
  }

  // An image pasted anywhere in the form is attached; anything else pastes as usual.
  function onPaste(event) {
    const pasted = pastedImages(event.clipboardData);
    if (!pasted.length) return;
    event.preventDefault();
    if (takesImages) addImages(mode, pasted);
    else document.getElementById(`${mode}-image-note`)?.scrollIntoView({ block: "nearest" });
  }
</script>

{#snippet imageList()}
  {#if images.length}
    <ul id="{mode}-images" class="images">
      {#each images as image, index (image.key)}
        <li>
          <div class="preview">
            <ImageThumb file={image.file} />
            <p class="file-name">{image.file.name}</p>
            <button
              type="button"
              class="remove"
              aria-label="Remove image {index + 1}"
              onclick={() => removeImage(mode, image.key)}
            >
              <ActionIcon name="close" />
            </button>
          </div>
          {#if takesImages && oversize(mode, image)}
            {@const large = oversize(mode, image)}
            <div class="problem" id="{mode}-image-{image.key}-notice" tabindex="-1">
              <p role="alert">
                <strong>Image too large</strong>
                It is {large.size}; your server takes images up to {large.max}.
                {#if large.failed}It couldn’t be resized, so remove it or pick a smaller one.
                {:else if !large.resizable}Resizing isn’t possible for this kind, so remove it or pick a smaller one.{/if}
              </p>
              {#if large.resizable}
                <button
                  type="button"
                  aria-label="Resize image {index + 1}"
                  aria-disabled={image.resizing ? "true" : undefined}
                  aria-busy={image.resizing ? "true" : undefined}
                  onclick={() => shrinkImage(mode, image.key)}
                >
                  {image.resizing ? "Resizing…" : "Resize image"}
                </button>
              {/if}
            </div>
          {:else if image.resizedFrom}
            <p class="notice" role="status" id="{mode}-image-{image.key}-notice" tabindex="-1">
              Resized from {megabytes(image.resizedFrom)} to {megabytes(image.file.size)}.
            </p>
          {/if}
          <textarea
            rows="2"
            aria-label="Description of image {index + 1}"
            placeholder="Describe the image for people who can’t see it"
            value={image.alt}
            oninput={(event) => describeImage(mode, image.key, event.currentTarget.value)}
          ></textarea>
        </li>
      {/each}
    </ul>
  {/if}

{/snippet}

{#snippet bar(counted)}
  <div class="bar">
    <input
      bind:this={picker}
      type="file"
      id="{mode}-file"
      accept="image/*"
      multiple
      hidden
      onchange={(event) => {
        addImages(mode, event.currentTarget.files);
        event.currentTarget.value = "";
      }}
    >
    <div class="compose-tools">
      <button
        type="button"
        id="{mode}-add-image"
        disabled={!takesImages}
        aria-disabled={full ? "true" : undefined}
        aria-describedby={takesImages ? undefined : `${mode}-image-note`}
        onclick={pick}
      >
        <ActionIcon name="image" />
        {full ? `${imageCountOf(maxImages())} added` : images.length ? "Add more images" : "Add images"}
      </button>
      {#if mention && counted}
        <button
          type="button"
          aria-controls="{mode}-text"
          aria-pressed={leadsWithMention(draft.text, mention)}
          aria-describedby={mentionHint ? `${mode}-mention-note` : undefined}
          onclick={() => onComposeInput(mode, toggleMention(draft.text, mention))}
        >
          <span class="mention-mark" aria-hidden="true">@</span>Mention
        </button>
      {/if}
    </div>
    {#if counted}<p id="{mode}-count" class="quiet" data-over={over ? "" : undefined}>{length}</p>{/if}
  </div>
{/snippet}


<!-- Escape closes the contextual composer from anywhere in the form. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
  id="{mode}-form"
  class="compose"
  onsubmit={(event) => {
    event.preventDefault();
    void sendCompose(mode);
  }}
  onpaste={onPaste}
  onkeydown={(event) => {
    if (contextual && event.key === "Escape" && !event.isComposing) closeReply();
  }}
>
  <fieldset id="{mode}-controls" disabled={app.busy}>
    <legend>{reply ? "Write a reply" : "Write a post"}</legend>
    {#if contextual}<h3 class="group-label">{reply ? "Your reply" : "Your post"}</h3>{/if}
    <div class="box">
      <textarea
        id="{mode}-text"
        name="text"
        aria-label={reply ? "Your reply" : "Your post"}
        aria-describedby="{mode}-count"
        placeholder={reply ? "Write your reply" : "What’s on your mind?"}
        value={draft.text}
        oninput={(event) => onComposeInput(mode, event.currentTarget.value)}
      ></textarea>

      {@render imageList()}

      {@render bar(true)}
    </div>
    {#each overList as account (account.actor)}
      <p class="notice" data-tone="warning" role="status">
        <strong>Over the limit for @{account.handle}</strong>
        The limit is {account.limits.characters}. Shorten the words, customize them for that account, or turn it off.
      </p>
    {/each}
    <p id="{mode}-image-note" class={note.unseen ? "sr" : "notice"} role="status">{note.text}</p>
    {#if mentionHint}<p id="{mode}-mention-note" class="notice">{mentionHint}</p>{/if}
    <!-- Told once when the limit is crossed, not on every character. -->
    <p class="sr" role="status">{over || anyOver ? "Over the character limit." : ""}</p>

    <div class="settings">
      <div class="setting">
        <label for="{mode}-visibility">Visibility</label>
        <select
          id="{mode}-visibility"
          name="visibility"
          value={visibilityOf(mode) ?? ""}
          aria-describedby="{mode}-visibility-note"
          onchange={(event) => setVisibility(mode, event.currentTarget.value)}
        >
          {#if !visibilityOf(mode)}<option value="" disabled>Choose…</option>{/if}
          {#each visibilityChoices(mode) as choice (choice.value)}
            <option value={choice.value}>{choice.label}</option>
          {/each}
        </select>
      </div>
      <div class="setting">
        <label for="{mode}-language">Language</label>
        <select
          id="{mode}-language"
          name="language"
          value={draft.language}
          onchange={(event) => setLanguage(mode, event.currentTarget.value)}
        >
          <option value="">Not set</option>
          {#each languages as language (language.code)}
            <option value={language.code}>{language.name}</option>
          {/each}
        </select>
      </div>
    </div>

    <p id="{mode}-visibility-note" class="notice" role="status">{visibilityHint}</p>

    <div class={restored ? "notice" : undefined}>
      <p id="{mode}-restored" role="status">{restored && confirming ? "Discard this draft?" : restored}</p>
      {#if restored && confirming}
        <div class="row">
          <button type="button" id="{mode}-keep" onclick={() => ask(false)}>Keep</button>
          <button type="button" class="destructive" onclick={() => discardDraft(mode)}>Discard</button>
        </div>
      {:else if restored}
        <button type="button" id="{mode}-discard" onclick={() => ask(true)}>Discard draft</button>
      {/if}
    </div>
    {#if several}
      <h3 class="group-label">Post to</h3>
      {#each app.accounts as account, index (account.actor)}
        {@const row = postRow(account)}
        {@const swaps = mentionRows(account)}
        {@const issues = accountIssues(account)}
        <fieldset class="lane post-lane" data-named data-account={account.actor} data-on={row.on ? "" : undefined}>
          <legend class="lane-name">
            <label class="pick">
              <input
                type="checkbox"
                aria-label="Post to @{account.handle}"
                checked={row.on}
                disabled={Boolean(row.reason)}
                onchange={(event) => setPostAccount(account.actor, event.currentTarget.checked)}
              >
              <Avatar {account} letters={letters[index]} />
              <AccountName handle={account.handle} />
            </label>
            {#if issues.length}<span class="flag" role="img" aria-label="Needs attention">!</span>{/if}
          </legend>
          {#if row.reason}
            <p class="notice" data-tone="warning">{row.reason}</p>
          {:else if row.on}
            {#each issues as issue}
              <p class="issue"><span class="flag" aria-hidden="true">!</span>{issue}</p>
            {/each}
            <!-- The same writing box, without the upload: locked to the post while kept in sync. -->
            <div class="box" data-synced={row.own ? undefined : ""}>
              <textarea
                id="post-text-{index}"
                aria-label="Your post as @{account.handle}"
                aria-describedby="post-count-{index}"
                readonly={!row.own}
                value={row.text}
                oninput={(event) => setAccountText(account.actor, event.currentTarget.value)}
              ></textarea>
              <div class="bar">
                <div class="compose-tools">
                  <button
                    type="button"
                    onclick={() => {
                      if (row.own && hasOwnChanges(account)) rejoining = { actor: account.actor, kind: "join" };
                      else separateText(account.actor, !row.own);
                    }}
                  >
                    {row.own ? "Keep in sync" : "Customize"}
                  </button>
                  {#if row.own && hasOwnChanges(account)}
                    <button type="button" onclick={() => (rejoining = { actor: account.actor, kind: "sync" })}>
                      Sync
                    </button>
                  {/if}
                </div>
                <p id="post-count-{index}" class="quiet" data-over={accountOver(account) ? "" : undefined}>
                  {lengthOf(account)}
                </p>
              </div>
            </div>
            {#if rejoining?.actor === account.actor && row.own}
              <div class="notice" data-tone="warning" role="status">
                <p>
                  {rejoining.kind === "sync"
                    ? "Replace this account’s words with the shared words? Its edits will be lost; the handles chosen for it are kept."
                    : "Go back to the shared words for this account? Its own words will be lost."}
                </p>
                <div class="row">
                  <button type="button" onclick={() => (rejoining = null)}>Keep its own</button>
                  <button
                    type="button"
                    class="destructive"
                    onclick={() => {
                      const { kind } = rejoining;
                      rejoining = null;
                      if (kind === "sync") syncText(account.actor);
                      else separateText(account.actor, false);
                    }}
                  >
                    {rejoining.kind === "sync" ? "Replace" : "Use shared words"}
                  </button>
                </div>
              </div>
            {/if}
            {#each swaps as swap (swap.handle)}
              <div class="handle-swap" data-unresolved={swap.replacement ? undefined : ""}>
                <label for="swap-{account.actor}-{swap.handle}">Mention {swap.handle} as</label>
                <div class="field">
                  <input
                    id="swap-{account.actor}-{swap.handle}"
                    type="text"
                    autocapitalize="none"
                    autocorrect="off"
                    spellcheck="false"
                    placeholder="{swap.example} or a link"
                    value={swap.replacement}
                    oninput={(event) => setSwap(account.actor, swap.handle, event.currentTarget.value)}
                  >
                  <button type="button" onclick={() => openFinder(account.actor, swap.handle)}>Find</button>
                </div>
                <button type="button" onclick={() => setSwap(account.actor, swap.handle, swap.handle)}>Keep as text</button>
              </div>
            {/each}
            {#if row.own && swaps.length}<p class="quiet">Handles chosen here are put in when you sync the words.</p>{/if}
            {#if images.length && !takesImagesFor(account)}<p class="quiet">Words only: no image upload.</p>{/if}
          {/if}
        </fieldset>
      {/each}
    {/if}
    <Messages section={mode} />
    <!-- One button per line: the main one first, then Cancel. -->
    <button
      type="submit"
      id="{mode}-send"
      class="primary"
      disabled={!draftReady(mode)}
      aria-busy={isBusy(`${mode}-send`) ? "true" : undefined}
    >
      <BusyLabel key="{mode}-send" idle="Post" busy="Posting…" />
    </button>
    {#if contextual}
      <button type="button" id="reply-cancel" onclick={closeReply}>Cancel</button>
    {/if}
  </fieldset>
</form>
