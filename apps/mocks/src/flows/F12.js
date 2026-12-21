import { inExtension, inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F12",
  title: "Problems",
  group: "System",
  devices: ["iphone", "ipad", "mac"],
  summary: "No network, a server that refuses, a link that isn’t on the Fediverse, a server that isn’t supported.",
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
      next: "Tap Try again when you’re back online",
      notes: [
        "UX: Keeps the link; says nothing was sent; one button. No error code.",
        "SwiftUI: `ContentUnavailableView` with a `Button`; `NWPathMonitor` can enable Try again by itself.",
      ],
    },
    {
      id: "slow",
      title: "A slow connection",
      set: (w) => {
        w.network = "slow";
        inExtension(w, "post");
        w.ui.loading = true;
      },
      next: "(wait)",
      notes: [
        "UX: A spinner with words, and the sheet still closes with Done at any time.",
        "UX: A request that takes over 15 seconds becomes “didn’t answer” with Try again.",
      ],
    },
    {
      id: "refused",
      title: "The server doesn’t answer",
      set: (w) => {
        inExtension(w, "failing");
        w.ui.problem = { kind: "refused", retry: true };
      },
      next: "Try again, or write a post with the link",
      notes: [
        "UX: Names the server. Offers the one useful alternative: share the link in a post of your own.",
        "UX: Servers can block unknown apps or hide posts from other servers (authorized fetch); the wording stays honest and short.",
      ],
    },
    {
      id: "toast-fail",
      title: "An action fails",
      set: (w) => {
        w.network = "refused";
        inExtension(w, "post");
        w.ui.toast = { id: "e", tone: "bad", text: "social.example didn’t answer. Nothing was sent." };
      },
      next: "Tap the action again",
      notes: ["UX: A failed action is a status, not a dialog; the buttons stay as they were, so trying again is one tap."],
    },
    {
      id: "plain",
      title: "Not on the Fediverse",
      set: (w) => {
        inSafari(w, "plain");
        inExtension(w, "plain");
        w.ui.problem = { kind: "plain" };
      },
      next: "Tap Write a post with this link",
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
        w.ui.app.onboarding = "connect";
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
