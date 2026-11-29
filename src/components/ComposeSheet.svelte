<script>
  // The composer: a reply to the loaded post, or a new post. Both can carry a language, and images when
  // the account's API takes them. A new post starts from the link field and is public.
  import { MAX_IMAGES, languageOptions } from "../lib/compose.js";
  import {
    addImages,
    app,
    canAttachImages,
    describeImage,
    draftReady,
    isBusy,
    onComposeInput,
    removeImage,
    sendCompose,
    setLanguage,
    settleFocus,
  } from "../state.svelte.js";
  import BusyLabel from "./BusyLabel.svelte";
  import ImageThumb from "./ImageThumb.svelte";
  import Messages from "./Messages.svelte";
  import Sheet from "./Sheet.svelte";

  const reply = $derived(app.composeMode === "reply");
  // Mastodon-compatible servers keep a reply as visible as the post it answers.
  const REACH = {
    unlisted: "Replies are public, but kept out of public timelines.",
    private: "Replies go to followers only.",
    direct: "Replies go only to the people mentioned.",
  };
  const reach = $derived(
    reply ? (REACH[app.resolved?.visibility] ?? "Replies are public.") : "Posts are public.",
  );
  const context = $derived(
    !app.current
      ? ""
      : reply && app.resolved?.name
        ? `To ${app.resolved.name}, as @${app.current.handle}.`
        : `As @${app.current.handle}.`,
  );
  const languages = languageOptions(navigator.language);
  const images = $derived(app.draft.images);
  const full = $derived(images.length >= MAX_IMAGES);
  let picker = $state();
</script>

<Sheet
  bind:open={app.composeOpen}
  docked
  id="compose-sheet"
  aria-labelledby="compose-title"
  onclose={settleFocus}
>
  <h2 id="compose-title">{reply ? "Reply" : "New post"}</h2>
  <p id="compose-context" class="quiet">{context}</p>
  <form
    id="compose-form"
    onsubmit={(event) => {
      event.preventDefault();
      void sendCompose();
    }}
  >
    <fieldset id="compose-controls" disabled={app.busy}>
      <legend>{reply ? "Write a reply" : "Write a post"}</legend>
      <label for="compose-text">{reply ? "Your reply" : "Your post"}</label>
      <textarea
        id="compose-text"
        name="text"
        rows="5"
        aria-describedby="compose-note"
        value={app.draft.text}
        oninput={(event) => onComposeInput(event.currentTarget.value)}
      ></textarea>
      <p id="compose-note" class="quiet">{reach}</p>

      {#if canAttachImages()}
        {#if images.length}
          <ul id="compose-images" class="images">
            {#each images as image, index (image.key)}
              <li>
                <ImageThumb file={image.file} />
                <div>
                  <label for="compose-alt-{image.key}">Description of image {index + 1}</label>
                  <textarea
                    id="compose-alt-{image.key}"
                    rows="2"
                    placeholder="For people who can’t see it"
                    value={image.alt}
                    oninput={(event) => describeImage(image.key, event.currentTarget.value)}
                  ></textarea>
                  <p class="quiet">{image.file.name}</p>
                </div>
                <button
                  type="button"
                  aria-label="Remove image {index + 1}"
                  onclick={() => removeImage(image.key)}>Remove</button
                >
              </li>
            {/each}
          </ul>
        {/if}
        <input
          bind:this={picker}
          type="file"
          id="compose-file"
          accept="image/*"
          multiple
          hidden
          onchange={(event) => {
            addImages(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        >
        <button
          type="button"
          id="compose-add-image"
          aria-disabled={full ? "true" : undefined}
          onclick={() => !full && picker.click()}
        >
          {full ? `${MAX_IMAGES} images added` : images.length ? "Add more images" : "Add images"}
        </button>
      {/if}

      <label for="compose-language">Language</label>
      <select
        id="compose-language"
        name="language"
        value={app.composeLanguage}
        onchange={(event) => setLanguage(event.currentTarget.value)}
      >
        <option value="">Not set</option>
        {#each languages as language (language.code)}
          <option value={language.code}>{language.name}</option>
        {/each}
      </select>

      <Messages section="compose" />
      <div class="row">
        <button type="button" id="compose-cancel" onclick={() => (app.composeOpen = false)}>Cancel</button>
        <button
          type="submit"
          id="compose-send"
          class="primary"
          disabled={!draftReady()}
          aria-busy={isBusy("compose-send") ? "true" : undefined}
        >
          <BusyLabel key="compose-send" idle={reply ? "Send" : "Post"} busy={reply ? "Sending…" : "Posting…"} />
        </button>
      </div>
    </fieldset>
  </form>
</Sheet>
