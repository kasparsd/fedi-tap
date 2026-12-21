import { done, inExtension, inSafari, signedIn } from "./helpers.js";

/** @type {import('./index.js').Flow} */
export default {
  id: "F7",
  title: "Profile link",
  group: "Share sheet",
  devices: ["iphone", "ipad", "mac"],
  summary: "Profile card, Follow, Follow requested, recent posts, Mention; browsing further opens the app.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "safari",
      title: "A profile in Safari",
      set: (w) => inSafari(w, "profile"),
      next: "Tap Share, then FediTap",
      advanceWhen: (w) => w.ui.share !== null,
      notes: ["UX: Profile URLs (`/@name`, `/users/name`) are recognised like post URLs; the extension asks the server for the actor."],
    },
    {
      id: "card",
      title: "Profile card",
      set: (w) => inExtension(w, "profile"),
      next: "Tap Follow",
      advanceWhen: (w) => w.reaction("profile").follow !== "no",
      notes: [
        "UX: A profile has Follow and Mention; the first few recent posts are plain text so the person knows who this is.",
        "UX: Locked accounts say so up front, because Follow becomes a request.",
        "SwiftUI: `ScrollView` header + `Section(\"Recent posts\")`; recent posts load with the profile (one request).",
      ],
    },
    {
      id: "requested",
      title: "Follow requested",
      set: (w) => {
        inExtension(w, "profile");
        done(w, "follow", "profile");
      },
      next: "Tap Mention",
      advanceTo: "mention",
      advanceWhen: (w) => w.ui.extView === "write",
      notes: [
        "UX: For a locked account the label says “Follow requested” and stays until the account answers. Undo withdraws the request.",
        "UX: For an open account it reads “Following”.",
      ],
    },
    {
      id: "more",
      title: "More posts: Open in FediTap",
      set: (w) => {
        inExtension(w, "profile");
        w.ui.openInApp = { targetId: "profile", what: "more posts" };
      },
      next: "Tap Open FediTap",
      advanceWhen: (w) => w.ui.host === "feditap",
      notes: [
        "UX: The Share card acts on the one thing shared and never browses. “More posts”, the author, a thread: all say “Open in FediTap”.",
        "Risk: On iOS an extension can’t open its app; if verification fails the dialog says “Open FediTap from your Home Screen”; the item is kept as the app’s next link.",
        "SwiftUI: `.confirmationDialog` with Open / Cancel; the app handles `feditap://open?url=…`.",
      ],
    },
    {
      id: "in-app",
      title: "In the app",
      set: (w) => {
        w.ui.host = "feditap";
        w.ui.app.tab = "open";
        w.ui.app.openTarget = "profile";
        w.ui.shareTarget = "profile";
      },
      next: "(the app is where you browse)",
      notes: ["UX: The app opens on the profile with the same card; browsing, threads and longer reading belong here."],
    },
    {
      id: "mention",
      title: "Mention",
      set: (w) => {
        inExtension(w, "profile");
        w.openMention();
      },
      next: "Write your post, tap Post",
      notes: ["UX: Mention opens a new post with the handle filled in; the From row is available (F15) because it is a post, not a reply."],
    },
  ],
};
