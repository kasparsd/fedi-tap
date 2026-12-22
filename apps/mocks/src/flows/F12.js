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
      title: "No Internet Connection",
      set: (w) => {
        w.network = "offline";
        inExtension(w, "post");
        w.ui.problem = { kind: "offline", retry: true };
      },
      next: "Tap Try Again when you’re back online",
      notes: [
        "UX: Nothing is cached, so the whole view is a `ContentUnavailableView`: “No Internet Connection”, “FediTap needs a connection to look up this link.” and one action, Try Again. No alert, no error code. With accounts cached the cards show instead, each with a “Can’t Reach …” row and Try Again (F8).",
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
        "UX: A spinner with words when nothing is known yet (this post is found only through your server), and the sheet still closes with the x at any time. When the page itself carried the post, it shows at once and each account’s card shows its own “Looking Up on …” skeleton (F2).",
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
        w.ui.status = { id: "e", tone: "bad", accountId: "mira", text: "Couldn’t Like", retry: { kind: "like", targetId: "post", accountId: "mira" } };
      },
      next: "Tap Try Again",
      notes: [
        "UX: A failed action is a card notice at the bottom of that account’s card, under its actions: `exclamationmark.circle.fill` and “Couldn’t Like” in red (the only red: a failed action the person must retry, as Messages’ “Not Delivered”) and a Try Again button, never a dialog or a toast; the buttons stay as they were. If Try Again fails as well it stays red; “Can’t Reach” and “Signed Out” are secondary. A server that fails to answer when the card opens is the card’s own state instead (F8). Reserve an `.alert` for failures that need a decision.",
        "SwiftUI: a `Label` row with a `Button(\"Try Again\")`, `.sensoryFeedback(.error, trigger:)`, announced with `AccessibilityNotification.Announcement`.",
      ],
    },
    {
      id: "plain",
      title: "Nothing to Act On Here",
      set: (w) => {
        inSafari(w, "plain");
        inExtension(w, "plain");
        w.ui.problem = { kind: "plain" };
      },
      next: "Tap Open in Browser",
      notes: [
        "UX: A link without a post is not an error. One action, Open in Browser; “This link isn’t a post FediTap can find on the Fediverse or Bluesky.” covers every network.",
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
      },
      next: "Choose another server",
      notes: [
        "UX: Said at connect time, never later, while typing: the footer under the field reads “Unsupported Server” and “This server doesn’t offer the sign-in FediTap needs.”, in secondary label colour (a state, not an error), and Continue stays disabled.",
        "UX: The supported-servers table is the web app’s; link it from the About screen.",
      ],
    },
  ],
};
