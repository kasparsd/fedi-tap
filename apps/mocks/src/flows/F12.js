import { inExtension, inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F12",
  title: "Problems",
  group: "System",
  devices: ["iphone", "ipad", "mac"],
  summary: "No network, a server that refuses, a link with nothing to act on, a server that isn’t supported.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "offline",
      title: "You’re offline",
      set: (w) => {
        w.network = "offline";
        inExtension(w, "post");
        w.ui.problem = { kind: "offline", retry: true };
      },
      next: "Tap Try Again when you’re back online",
      notes: [
        "UX: Keeps the link; says nothing was sent; one button. No error code.",
        "SwiftUI: `ContentUnavailableView` with a `Button`; `NWPathMonitor` can enable Try Again by itself.",
      ],
    },
    {
      id: "slow",
      title: "A slow connection",
      set: (w) => {
        w.network = "slow";
        inExtension(w, "images");
        w.ui.loading = true;
      },
      next: "(wait)",
      notes: [
        "UX: A spinner with words when nothing is known yet (this post is found only through your server), and the sheet still closes with the x at any time. When the page itself carried the post, it shows at once and each account’s card shows its own “Looking up on …” skeleton (F2).",
        "UX: A request that takes over 15 seconds becomes “didn’t answer” with Try Again.",
      ],
    },
    {
      id: "refused",
      title: "The server doesn’t answer",
      set: (w) => {
        inExtension(w, "failing");
        w.ui.problem = { kind: "refused", retry: true };
      },
      next: "Try Again, or write a post with the link",
      notes: [
        "UX: Names the server. Offers the one useful alternative: share the link in a post of your own.",
        "UX: Servers can block unknown apps or hide posts from other servers (authorized fetch); the wording stays honest and short.",
      ],
    },
    {
      id: "action-fails",
      title: "An action fails",
      set: (w) => {
        w.network = "refused";
        inExtension(w, "post");
        w.ui.status = { id: "e", tone: "bad", accountId: "mira", text: "Couldn’t reach social.example. Nothing was sent.", retry: { kind: "like", targetId: "post", accountId: "mira" } };
      },
      next: "Tap Retry",
      notes: [
        "UX: A failed action is a card notice at the bottom of that account’s card, under its actions: a red symbol, one plain sentence and a Retry button (the only red is for an error the person can act on), never a dialog or a toast; the buttons stay as they were. A server that fails to answer when the card opens is the card’s own state instead (F8). Reserve an `.alert` for failures that need a decision.",
        "SwiftUI: a `Label` row with a `Button(\"Retry\")`, `.sensoryFeedback(.error, trigger:)`, announced with `AccessibilityNotification.Announcement`.",
      ],
    },
    {
      id: "plain",
      title: "Nothing to act on here",
      set: (w) => {
        inSafari(w, "plain");
        inExtension(w, "plain");
        w.ui.problem = { kind: "plain" };
      },
      next: "Tap Write a Post with This Link",
      notes: [
        "UX: A link without a post is not an error: it is still shareable. The primary button leads to the composer (F5).",
        "UX: No author hint here, since the page has no `fediverse:creator`.",
      ],
    },
    {
      id: "unsupported",
      title: "A server that isn’t supported",
      set: (w) => {
        w.ui.host = "feditap";
        w.ui.app.onboarding = "welcome";
        w.ui.connectField = "legacy.example";
        w.ui.connectError = { kind: "unsupported", host: "legacy.example" };
      },
      next: "Choose another server",
      notes: [
        "UX: Said at connect time, never later. Lists what is needed (client API) without jargon in the first sentence.",
        "UX: The supported-servers table is the web app’s; link it from the About screen.",
      ],
    },
  ],
};
