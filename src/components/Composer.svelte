<script>
  // Writes a reply to the loaded post (`mode="reply"`, opened under its actions) or a new post
  // (`mode="post"`, always open in the Post tab). Both can carry a language, and images when the account's
  // API takes them. It is part of the page, not a sheet, so what is above it stays in view and in reach.
  import { MAX_IMAGES, languageOptions } from "../lib/compose.js";
  import {
    addImages,
    app,
    canAttachImages,
    closeReply,
    describeImage,
    draftReady,
    isBusy,
    onComposeInput,
    removeImage,
    sendCompose,
    setLanguage,
  } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";
  import BusyLabel from "./BusyLabel.svelte";
  import ImageThumb from "./ImageThumb.svelte";
  import Messages from "./Messages.svelte";

  let { mode } = $props();
  const reply = $derived(mode === "reply");
  const draft = $derived(app.drafts[mode]);
  const images = $derived(draft.images);
  const full = $derived(images.length >= MAX_IMAGES);

  // Mastodon-compatible servers keep a reply as visible as the post it answers.
  const REACH = {
    unlisted: "Replies are public, but kept out of public timelines.",
    private: "Replies go to followers only.",
    direct: "Replies go only to the people mentioned.",
  };
  const note = $derived(
    reply ? (REACH[app.resolved?.visibility] ?? "Replies are public.") : "Posts are public.",
  );
  const context = $derived(
    app.resolved?.name
      ? `To ${app.resolved.name}, as @${app.current.handle}.`
      : `As @${app.current.handle}.`,
  );
  const languages = languageOptions(navigator.language);
  let picker = $state();
</script>

<!-- Escape closes a reply from anywhere in the form, as it closed the sheet; it is a shortcut for Cancel. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<form
  id="{mode}-form"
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
    {#if reply}<p id="reply-context" class="quiet">{context}</p>{/if}
    <label for="{mode}-text">{reply ? "Your reply" : "Your post"}</label>
    <textarea
      id="{mode}-text"
      name="text"
      rows={reply ? 4 : 6}
      aria-describedby="{mode}-note"
      value={draft.text}
      oninput={(event) => onComposeInput(mode, event.currentTarget.value)}
    ></textarea>
    <p id="{mode}-note" class="quiet">{note}</p>

    {#if canAttachImages() && images.length}
      <ul id="{mode}-images" class="images">
        {#each images as image, index (image.key)}
          <li>
            <ImageThumb file={image.file} />
            <div>
              <label for="{mode}-alt-{image.key}">Description of image {index + 1}</label>
              <textarea
                id="{mode}-alt-{image.key}"
                rows="2"
                placeholder="For people who can’t see it"
                value={image.alt}
                oninput={(event) => describeImage(mode, image.key, event.currentTarget.value)}
              ></textarea>
              <p class="quiet">{image.file.name}</p>
            </div>
            <button
              type="button"
              aria-label="Remove image {index + 1}"
              onclick={() => removeImage(mode, image.key)}>Remove</button
            >
          </li>
        {/each}
      </ul>
    {/if}

    <div class="tools">
      {#if canAttachImages()}
        <div>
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
            {images.length ? `Images (${images.length} of ${MAX_IMAGES})` : "Add images"}
          </button>
        </div>
      {/if}
      <div>
        <label class="sr" for="{mode}-language">Language</label>
        <select
          id="{mode}-language"
          name="language"
          value={app.composeLanguage}
          onchange={(event) => setLanguage(event.currentTarget.value)}
        >
          <option value="">Language: not set</option>
          {#each languages as language (language.code)}
            <option value={language.code}>{language.name}</option>
          {/each}
        </select>
      </div>
    </div>
    {#if !canAttachImages()}
      <p class="quiet">This server’s API has no image upload, so images aren’t offered.</p>
    {/if}

    <Messages section={mode} />
    {#if reply}
      <div class="row">
        <button type="button" id="reply-cancel" onclick={closeReply}>Cancel</button>
        <button
          type="submit"
          id="reply-send"
          class="primary"
          disabled={!draftReady(mode)}
          aria-busy={isBusy("reply-send") ? "true" : undefined}
        >
          <BusyLabel key="reply-send" idle="Send" busy="Sending…" />
        </button>
      </div>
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
