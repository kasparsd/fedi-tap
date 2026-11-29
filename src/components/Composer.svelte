<script>
  // Writes a reply to the loaded post (`mode="reply"`, opened under its actions) or a new post
  // (`mode="post"`, always open in the Post tab). Both can carry a language, and images when the account's
  // API takes them. It is part of the page, not a sheet, so what is above it stays in view and in reach.
  import { languageOptions, VISIBILITIES } from "../lib/compose.js";
  import {
    addImages,
    app,
    canAttachImages,
    characters,
    closeReply,
    describeImage,
    draftReady,
    isBusy,
    maxImages,
    onComposeInput,
    postVisibility,
    removeImage,
    replyVisibility,
    sendCompose,
    setLanguage,
    setPostVisibility,
    visibilityChoices,
  } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";
  import BusyLabel from "./BusyLabel.svelte";
  import ImageThumb from "./ImageThumb.svelte";
  import Messages from "./Messages.svelte";

  let { mode } = $props();
  const reply = $derived(mode === "reply");
  const draft = $derived(app.drafts[mode]);
  const images = $derived(draft.images);
  const full = $derived(images.length >= maxImages());
  // How much of the server's limit the words use; null where the server states none.
  const count = $derived(characters(mode));
  const over = $derived(count ? count.used > count.max : false);

  // Mastodon-compatible servers keep a reply as visible as the post it answers.
  const REACH = {
    unlisted: "Replies are public, but kept out of public timelines.",
    private: "Replies go to followers only.",
    direct: "Replies go only to the people mentioned.",
  };
  // A reply is never wider than the post it answers or than the account's own setting; when the account's is
  // narrower, the note says so.
  const note = $derived(
    reply
      ? `${REACH[replyVisibility()] ?? "Replies are public."}${
          replyVisibility() === app.resolved?.visibility
            ? ""
            : " That is your account’s default, which is narrower than the post’s."
        }`
      : VISIBILITIES.find((choice) => choice.value === postVisibility())?.note,
  );
  // A reply says who it answers. Who posts is the account in the header just above, and the confirmation
  // names it afterwards, so neither form repeats it.
  const context = $derived(reply && app.resolved?.name ? `To ${app.resolved.name}.` : "");
  const languages = languageOptions(navigator.language);
  let picker = $state();
</script>

<!-- Escape closes a reply from anywhere in the form; it is a shortcut for Cancel. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
  id="{mode}-form"
  class="compose"
  onsubmit={(event) => {
    event.preventDefault();
    void sendCompose(mode);
  }}
  onkeydown={(event) => {
    if (reply && event.key === "Escape") closeReply();
  }}
>
  <fieldset id="{mode}-controls" disabled={app.busy}>
    <legend>{reply ? "Write a reply" : "Write a post"}</legend>
    {#if context}<p id="{mode}-context" class="quiet">{context}</p>{/if}
    <label for="{mode}-text">{reply ? "Your reply" : "Your post"}</label>
    <textarea
      id="{mode}-text"
      name="text"
      rows={reply ? 4 : 6}
      aria-describedby={count ? `${mode}-count ${mode}-note` : `${mode}-note`}
      value={draft.text}
      oninput={(event) => onComposeInput(mode, event.currentTarget.value)}
    ></textarea>
    {#if count}
      <p id="{mode}-count" class="quiet" data-over={over ? "" : undefined}>
        {over ? `${count.used - count.max} over the limit of ${count.max}.` : `${count.used} of ${count.max}`}
      </p>
      <!-- Told once when the limit is crossed, not on every character. -->
      <p class="sr" role="status">{over ? "Over the character limit." : ""}</p>
    {/if}
    {#if !reply}
      <label for="post-visibility">Who can see it</label>
      <select
        id="post-visibility"
        name="visibility"
        aria-describedby="post-note"
        value={postVisibility()}
        onchange={(event) => setPostVisibility(event.currentTarget.value)}
      >
        {#each visibilityChoices() as choice (choice.value)}
          <option value={choice.value}>{choice.label}</option>
        {/each}
      </select>
    {/if}
    <p id="{mode}-note" class="quiet">{note}</p>

    {#if canAttachImages()}
      {#if images.length}
        <ul id="{mode}-images" class="images">
          {#each images as image, index (image.key)}
            <li>
              <ImageThumb file={image.file} />
              <label for="{mode}-alt-{image.key}">Description of image {index + 1}</label>
              <textarea
                id="{mode}-alt-{image.key}"
                rows="2"
                placeholder="For people who can’t see it"
                value={image.alt}
                oninput={(event) => describeImage(mode, image.key, event.currentTarget.value)}
              ></textarea>
              <p class="quiet">{image.file.name}</p>
              <button type="button" onclick={() => removeImage(mode, image.key)}>
                Remove image {index + 1}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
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
      <button
        type="button"
        id="{mode}-add-image"
        aria-disabled={full ? "true" : undefined}
        onclick={() => !full && picker.click()}
      >
        <ActionIcon name="image" />
        {full ? `${maxImages()} images added` : images.length ? "Add more images" : "Add images"}
      </button>
    {:else}
      <p class="quiet">This server’s API has no image upload, so images aren’t offered.</p>
    {/if}

    <label for="{mode}-language">Language</label>
    <select
      id="{mode}-language"
      name="language"
      value={app.composeLanguage}
      onchange={(event) => setLanguage(event.currentTarget.value)}
    >
      <option value="">Not set</option>
      {#each languages as language (language.code)}
        <option value={language.code}>{language.name}</option>
      {/each}
    </select>

    <Messages section={mode} />
    <!-- One button per line: the main one first, then Cancel. -->
    {#if reply}
      <button
        type="submit"
        id="reply-send"
        class="primary"
        disabled={!draftReady(mode)}
        aria-busy={isBusy("reply-send") ? "true" : undefined}
      >
        <BusyLabel key="reply-send" idle="Send" busy="Sending…" />
      </button>
      <button type="button" id="reply-cancel" onclick={closeReply}>Cancel</button>
    {:else}
      <button
        type="submit"
        id="post-send"
        class="primary"
        disabled={!draftReady(mode)}
        aria-busy={isBusy("post-send") ? "true" : undefined}
      >
        <BusyLabel key="post-send" idle="Post" busy="Posting…" />
      </button>
    {/if}
  </fieldset>
</form>
