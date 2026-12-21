<script>
  // The status under the cards for what isn't one account's ("Posted as @mira@social.example", "Draft kept for …"): a
  // SectionFooter (about the whole post), announced to VoiceOver. An account's own state ("Reply Sent", a failed Like with
  // Try Again) is a CardNotice inside its card instead. It replaces the toast: feedback sits next to the thing it describes
  // (HIG Feedback); a like's success is quiet: the button itself (filled symbol, "Liked") plus a haptic.
  // SwiftUI: the footer Text of the last Section, `.accessibilityAddTraits(.updatesFrequently)`; on change
  // `AccessibilityNotification.Announcement(status).post()` and `.sensoryFeedback(.success | .error, trigger: status)`.
  import { useWorld } from "../devices/context.js";
  import SectionFooter from "../kit/SectionFooter.svelte";

  const w = useWorld();
  const s = $derived(w.ui.status?.accountId ? null : w.ui.status);
</script>

<div role="status" aria-live="polite">
  {#if s}<SectionFooter lines={[s.text]} />{/if}
</div>
