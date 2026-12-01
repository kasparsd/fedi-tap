<script>
  // Writes a reply to the loaded post (`mode="reply"`, opened under its actions) or a new post
  // (`mode="post"`, always open in the Post tab). One writing box holds the words, the images and the bar
  // with Add images and the length; who can see it and the language follow as two rows. It is part of the
  // page, not a sheet, so what is above it stays in view and in reach.
  import { languageOptions } from "../lib/compose.js";
  import {
    addImages,
    app,
    canAttachImages,
    characters,
    closeReply,
    describeImage,
    draftReady,
    explainNoImages,
    isBusy,
    maxImages,
    onComposeInput,
    removeImage,
    sendCompose,
    setLanguage,
    setVisibility,
    visibilityChoices,
    visibilityOf,
  } from "../state.svelte.js";
  import ActionIcon from "./ActionIcon.svelte";
  import BusyLabel from "./BusyLabel.svelte";
  import ImageThumb from "./ImageThumb.svelte";
  import Messages from "./Messages.svelte";

  let { mode } = $props();
  const reply = $derived(mode === "reply");
  const draft = $derived(app.drafts[mode]);
  const images = $derived(draft.images);
  const takesImages = $derived(canAttachImages());
  const full = $derived(takesImages && images.length >= maxImages());
  // Against the server's limit where it states one, else just how long the words are.
  const count = $derived(characters(mode));
  const over = $derived(count.max ? count.used > count.max : false);
  const length = $derived.by(() => {
    if (!count.max) return `${count.used} ${count.used === 1 ? "character" : "characters"}`;
    return over ? `${count.used - count.max} over the limit of ${count.max}.` : `${count.used} of ${count.max}`;
  });
  const languages = languageOptions(navigator.language);
  let picker = $state();

  function addOrExplain() {
    if (!takesImages) void explainNoImages(mode);
    else if (!full) picker.click();
  }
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
    <!-- The Post tab names its form; under a post's actions the reply needs a label of its own. -->
    {#if reply}<h3 class="group-label">Your reply</h3>{/if}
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
        <button
          type="button"
          id="{mode}-add-image"
          aria-disabled={!takesImages || full ? "true" : undefined}
          onclick={addOrExplain}
        >
          <ActionIcon name="image" />
          {full ? `${maxImages()} images added` : images.length ? "Add more images" : "Add images"}
        </button>
        <p id="{mode}-count" class="quiet" data-over={over ? "" : undefined}>{length}</p>
      </div>
    </div>
    <!-- Told once when the limit is crossed, not on every character. -->
    <p class="sr" role="status">{over ? "Over the character limit." : ""}</p>

    <div class="settings">
      <label for="{mode}-visibility">Visibility</label>
      <select
        id="{mode}-visibility"
        name="visibility"
        value={visibilityOf(mode)}
        onchange={(event) => setVisibility(mode, event.currentTarget.value)}
      >
        {#each visibilityChoices(mode) as choice (choice.value)}
          <option value={choice.value}>{choice.label}</option>
        {/each}
      </select>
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
    {#if reply}
      <button type="button" id="reply-cancel" onclick={closeReply}>Cancel</button>
    {/if}
  </fieldset>
</form>
