<script>
  // Account picture without a photo: the Contacts monogram, a systemGray gradient with white initials (no per-person colours,
  // no remote images in the mocks). `hue` is accepted and ignored.
  // SwiftUI counterpart: AsyncImage in a Circle() clip, with this as the placeholder.
  /** @type {{ name: string, hue?: number, size?: string, ring?: boolean, badge?: string }} */
  let { name, hue = 0, size = "2.4em", ring = false, badge = "" } = $props();
  const initials = $derived(
    name
      .split(/\s+/)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase(),
  );
</script>

<span
  class="avatar"
  class:ring
  style:width={size}
  style:height={size}
    aria-hidden="true"
>
  {initials}
  {#if badge}<span class="badge">{badge}</span>{/if}
</span>

<style>
  .avatar {
    position: relative;
    flex: none;
    display: inline-grid;
    place-items: center;
    border-radius: 50%;
    background: linear-gradient(180deg, var(--gray2), var(--gray));
    color: var(--on-tint);
    font-weight: 600;
    font-size: 0.82em;
    letter-spacing: 0.02em;
  }
  .avatar.ring {
    box-shadow: 0 0 0 0.12em var(--bg), 0 0 0 0.24em var(--tint);
  }
  .badge {
    position: absolute;
    right: -0.15em;
    bottom: -0.15em;
    width: 1.1em;
    height: 1.1em;
    border-radius: 50%;
    background: var(--tint);
    border: 0.12em solid var(--bg);
    font-size: 0.65em;
  }
</style>
