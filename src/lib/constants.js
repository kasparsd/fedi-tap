export const SCOPE = "read write";
export const SIGN_IN_KEY = "fedishare.sign-in";
export const AS_PROFILE = "https://www.w3.org/ns/activitystreams";
export const PUBLIC = `${AS_PROFILE}#Public`;
export const ACTIVITY_TYPE = `application/ld+json; profile="${AS_PROFILE}"`;
export const ACTOR_TYPES = new Set(["Person", "Service", "Group", "Organization", "Application"]);
export const ACTOR_ACCEPT = `application/activity+json, application/ld+json; profile="${AS_PROFILE}"`;
// For reading a server straight from the page. A CORS-safelisted value (no quotes or other special
// characters), so the browser sends no preflight, which many servers answer with a 404.
export const PUBLIC_ACCEPT = "application/activity+json";
export const WP_SETTING =
  "On WordPress, turn on Settings › ActivityPub › Advanced › ActivityPub API.";
export const MAX_RESPONSE = 1000000;
export const MAX_HTML = 20000;
export const DRAFTS_KEY = "feditap.drafts";
export const TAB_KEY = "feditap.tab";
// The visibility of the last new post sent, which the next one starts with.
export const VISIBILITY_KEY = "feditap.visibility";

// idle: button label. done: button label once sent. doing: label while sending. sent: the result, before " as @account".
// undone: the result of undoing. noun and verb name the action in errors.
export const ACTIONS = {
  like: {
    idle: "Like",
    done: "Liked",
    doing: "Liking…",
    sent: "Liked",
    undone: "Like undone",
    noun: "Like",
    verb: "like",
  },
  repost: {
    idle: "Repost",
    done: "Reposted",
    doing: "Reposting…",
    sent: "Reposted",
    undone: "Repost undone",
    noun: "Repost",
    verb: "repost",
  },
  bookmark: {
    idle: "Bookmark",
    done: "Bookmarked",
    doing: "Saving…",
    sent: "Bookmarked",
    undone: "Bookmark removed",
    noun: "Bookmark",
    verb: "bookmark",
  },
  reply: { idle: "Reply", doing: "Posting…", sent: "Reply sent", noun: "Reply", verb: "reply" },
  post: { idle: "New post", doing: "Posting…", sent: "Posted", noun: "Post", verb: "post" },
  follow: {
    idle: "Follow",
    done: "Requested",
    doing: "Sending…",
    sent: "Follow request sent",
    undone: "Follow undone",
    noun: "Follow request",
    verb: "follow",
    // For a network where a follow takes effect at once, with no one to approve it.
    immediate: { done: "Following", sent: "Followed", noun: "Follow" },
  },
};

export const WORDPRESS_HELP = {
  href: "https://activitypub.blog/2026/04/22/8-1-0-by-the-numbers/",
  text: "WordPress setup instructions",
};
export const CORS_HELP = {
  href: "https://github.com/kasparsd/fedi-tap/blob/main/docs/development.md#cors",
  text: "Troubleshoot CORS",
};
