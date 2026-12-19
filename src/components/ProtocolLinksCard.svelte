<script>
  import { LINK_SCHEMES } from "../lib/url.js";

  // Safari and mobile browsers have no such method, so they get no card at all.
  const canRegister = "registerProtocolHandler" in navigator;

  // What each scheme is for; `LINK_SCHEMES` has the order.
  const uses = {
    "web+activitypub": "any post or profile",
    "web+follow": "a profile to follow",
    "web+reply": "a post to reply to; the reply box opens too",
    "web+share": "a post to share",
  };

  // One call per scheme, each from its own click: browsers ignore or bundle calls made without one.
  // The browser asks the person to confirm and never says whether a scheme is already registered, so
  // the button can't show a done state. The address has to be on this page's origin, and `%s` is
  // where the browser puts the clicked link.
  const register = (scheme) =>
    navigator.registerProtocolHandler(scheme, `${location.origin}${location.pathname}?url=%s`);
</script>

<!-- Registering the app for `web+` links: a card of its own, as it is about links in the browser, not the
     share sheet, and only where the browser can do it. -->
{#if canRegister}
  <section id="links-card">
    <details id="protocol-links">
      <summary>Open Fediverse links in this browser</summary>
      <p class="quiet">
        Some sites link to a post or profile with a <code>web+</code> address, such as
        <code>web+follow:example.social/@alice</code>, and leave it to you where it opens, as with an
        email link. Register the kinds you want to open in ⁂tap and confirm when the browser asks. To
        undo it, remove the handler in the browser’s settings.
      </p>
      <ul class="quiet">
        {#each LINK_SCHEMES as scheme (scheme)}
          <li><code>{scheme}:</code> for {uses[scheme]}</li>
        {/each}
      </ul>
      <div class="actions" data-count="1">
        {#each LINK_SCHEMES as scheme (scheme)}
          <button type="button" onclick={() => register(scheme)}>Register {scheme}:</button>
        {/each}
      </div>
    </details>
  </section>
{/if}

<style>
  /* The last button keeps clear of the next disclosure, as in the Shortcut card. */
  details[open] {
    margin-block-end: calc(var(--space-1) / 2);
  }
</style>
