import { signedIn } from "./helpers.js";

/** @param {import('../model/world.svelte.js').World} w @param {number[]} ids */
function photosShared(w, ids) {
  w.ui.host = "photos";
  w.ui.photosSelected = ids;
  w.ui.shareTarget = "photos";
}

/** @param {import('../model/world.svelte.js').World} w */
function composer(w) {
  photosShared(w, [0, 1, 2]);
  w.ui.share = "ext";
  w.openPhotos();
}

/** @type {import('./index.js').Flow} */
export default {
  id: "F6",
  title: "Share photos",
  group: "Share sheet",
  devices: ["iphone", "ipad"],
  summary: "From Photos to a new post with up to four images, each with a description; too many or too large images; closing while it sends.",
  base(w) {
    signedIn(w);
  },
  steps: [
    {
      id: "select",
      title: "Pick photos",
      set: (w) => photosShared(w, [0, 1, 2]),
      next: "Tap Share",
      advanceWhen: (w) => w.ui.share === "system",
      notes: [
        "UX: Photos and Files share images as file URLs; the extension receives `NSItemProvider`s of type `public.image`.",
        "SwiftUI: activation rule: `NSExtensionActivationSupportsImageWithMaxCount = 4` (more are accepted and trimmed, see below).",
      ],
    },
    {
      id: "share",
      title: "Choose FediTap",
      set: (w) => {
        photosShared(w, [0, 1, 2]);
        w.ui.share = "system";
      },
      next: "Tap FediTap",
      advanceWhen: (w) => w.ui.share === "ext",
      notes: ["UX: Same app row. Photos are only shared from the Share card; the Safari extension (F16) has no photos."],
    },
    {
      id: "compose",
      title: "New post with images",
      set: composer,
      next: "Describe each image",
      advanceWhen: (w) => w.extDraft.images.every((i) => i.alt.trim().length > 0),
      notes: [
        "UX: Each image has a description field right beside it. An image without a description is allowed, but the footer asks for one.",
        "UX: The From row starts with the current account; more accounts is F15.",
        "SwiftUI: thumbnails via `CGImageSourceCreateThumbnailAtIndex`: don’t decode full photos in an extension (memory).",
        "UX: Decided: descriptions are asked for, not required. Post stays enabled; each image without one shows “Add a description” and the composer says why once.",
      ],
    },
    {
      id: "described",
      title: "Descriptions written",
      set: (w) => {
        composer(w);
        const alts = ["Green hills under a pale sky.", "Calm sea at dusk.", "City skyline at sunset."];
        w.extDraft.images.forEach((img, i) => (img.alt = alts[i]));
        w.extDraft.text = "A good day outside.";
      },
      next: "Tap Post",
      advanceWhen: (w) => !!w.ui.toast?.text.startsWith("Posted"),
      notes: ["UX: Descriptions travel with each image (`description` in the Mastodon API, `name` on an ActivityPub attachment)."],
    },
    {
      id: "uploading",
      title: "Uploading, then posting",
      set: (w) => {
        composer(w);
        w.extDraft.text = "A good day outside.";
        w.extDraft.sending = true;
        w.extDraft.stage = "Uploading image 2 of 3…";
      },
      next: "Wait, or tap Cancel to close early",
      advanceWhen: (w) => w.ui.closeEarly,
      notes: [
        "UX: The sheet stays open with progress (image uploads, then the post) until the server has accepted it, then shows the result.",
        "Risk: An extension is ended as soon as its sheet closes; running work is lost. No background-upload chains: they would wake the app, not the extension.",
        "SwiftUI: `ProgressView(value:)` fed by the upload task; Post is replaced by the progress while sending.",
      ],
    },
    {
      id: "close-early",
      title: "Closing while it sends",
      set: (w) => {
        composer(w);
        w.extDraft.text = "A good day outside.";
        w.extDraft.sending = true;
        w.extDraft.stage = "Uploading image 2 of 3…";
        w.ui.closeEarly = true;
      },
      next: "Tap Close",
      advanceWhen: (w) => w.ui.share === null,
      notes: [
        "UX: Closing early saves the post to the shared outbox and says “FediTap will finish this when you open it”. Honest about the limit; no promise of background work.",
        "UX: The app finishes it on next launch and lists it in Recent (see the next step).",
        "SwiftUI: `.confirmationDialog` on Cancel while `sending`; the outbox is a JSON file in the app group container.",
        "UX: Decided: no notifications in 1.0. A post left in the outbox is finished on the next launch and listed in Recent; asking for notification permission just for that isn’t worth it.",
      ],
    },
    {
      id: "finish-in-app",
      title: "Finished in the app",
      set: (w) => {
        w.ui.host = "feditap";
        w.ui.app.tab = "open";
        w.outbox.unshift({ id: "pending", text: "Post with 3 images", accountId: "mira", time: "waiting", pending: true });
      },
      next: "Tap Finish",
      advanceWhen: (w) => !w.outbox.some((o) => o.pending),
      notes: [
        "UX: Recent shows the waiting post first, with one Finish button; the app never sends it behind your back.",
        "UX: If it fails again the post stays here with the reason.",
      ],
    },
    {
      id: "too-many",
      title: "More than four photos",
      set: (w) => {
        photosShared(w, [0, 1, 2, 3, 4, 5]);
        w.ui.share = "ext";
        w.openPhotos([0, 1, 2, 3, 4, 5]);
      },
      next: "(the first four are attached)",
      notes: [
        "UX: Never fail silently: the notice says how many were attached and why. The person can still remove one.",
        "Q: Offer “Make a thread with the rest”? Out of scope for 1.0.",
      ],
    },
    {
      id: "too-large",
      title: "An image that is too large",
      set: (w) => {
        photosShared(w, [0, 1]);
        w.ui.share = "ext";
        w.openPhotos([0, 1]);
        w.extDraft.imageNotice = "One image was 38 MB. FediTap scales it down to fit what social.example accepts (16 MB).";
      },
      next: "(scaled automatically)",
      notes: [
        "UX: Scale down only when it doesn’t change the picture meaningfully; say so. Videos are not supported in 1.0.",
        "SwiftUI: `ImageIO` re-encode to the server’s `media_attachments.image_size_limit` read from `/api/v2/instance`.",
      ],
    },
  ],
};
