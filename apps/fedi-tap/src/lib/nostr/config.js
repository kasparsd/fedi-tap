// Where Nostr is read from. The public relays unless the build names one relay to use instead of
// every other: the dev server and the end-to-end tests point at the mock's (`tools/mock-nostr.js`).
// Nothing sets it in production.
const env = import.meta.env ?? {};

export const ONLY_RELAY = env.VITE_NOSTR_RELAY || "";
