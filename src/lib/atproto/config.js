// Where atproto is read from. The defaults are the public ones; the end-to-end tests set these
// build-time variables to point at the mock server (`tools/mock-atproto.js`). Nothing sets them in production.
const env = import.meta.env ?? {};

/** The public AppView that answers profile and post reads with no sign-in. */
export const APPVIEW = env.VITE_ATPROTO_APPVIEW || "https://public.api.bsky.app";

/** The web clients whose profile and post pages are links to atproto accounts and posts. */
export const CLIENT_HOSTS = new Set((env.VITE_ATPROTO_CLIENT_HOSTS || "bsky.app").split(","));

/** The directory that resolves `did:plc` identifiers to their documents (and so to their server). */
export const PLC_DIRECTORY = env.VITE_ATPROTO_PLC || "https://plc.directory/";
