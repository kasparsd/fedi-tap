// A mock Nostr relay (NIP-01, reads only) on the dev server, with a few signed events. The keys are
// fixed and public, so the links stay the same from run to run; they are for nothing else.

import { naddrEncode, neventEncode, npubEncode } from "nostr-tools/nip19";
import { finalizeEvent, getPublicKey } from "nostr-tools/pure";
import { WebSocketServer } from "ws";

export const RELAY_PATH = "/_dev/nostr-relay";

const KEYS = { alice: new Uint8Array(32).fill(1), bob: new Uint8Array(32).fill(2) };
const pubkeys = Object.fromEntries(
  Object.entries(KEYS).map(([name, key]) => [name, getPublicKey(key)]),
);

const sign = (user, kind, content, tags = []) =>
  finalizeEvent({ kind, content, tags, created_at: 1_790_000_000 }, KEYS[user]);

const note = sign("alice", 1, "Hello from the mock Nostr relay.");
const article = sign("alice", 30023, "The **whole** article, in Markdown.", [
  ["d", "mock-article"],
  ["title", "A long-form post"],
  ["summary", "What the article says, in short."],
]);
// Bob has posted but published no profile.
const unnamed = sign("bob", 1, "A post by an account with no profile.");

const EVENTS = [
  sign("alice", 0, JSON.stringify({ name: "Alice Nostr", about: "A mock Nostr account." })),
  note,
  article,
  unnamed,
];

/** The sample links the dev page lists and the tests open. */
export const NOSTR_SAMPLES = {
  profile: npubEncode(pubkeys.alice),
  note: neventEncode({ id: note.id, author: pubkeys.alice }),
  article: naddrEncode({ kind: 30023, pubkey: pubkeys.alice, identifier: "mock-article" }),
  unnamed: neventEncode({ id: unnamed.id }),
  missing: neventEncode({ id: "0".repeat(64) }),
};

function matches(event, filter) {
  return (
    (!filter.ids || filter.ids.includes(event.id)) &&
    (!filter.authors || filter.authors.includes(event.pubkey)) &&
    (!filter.kinds || filter.kinds.includes(event.kind)) &&
    (!filter["#d"] ||
      event.tags.some(([name, value]) => name === "d" && filter["#d"].includes(value)))
  );
}

function answer(socket, data) {
  let message;
  try {
    message = JSON.parse(data);
  } catch {
    return;
  }
  const [type, id, filter] = Array.isArray(message) ? message : [];
  if (type !== "REQ" || !filter) return;
  for (const event of EVENTS) {
    if (matches(event, filter)) socket.send(JSON.stringify(["EVENT", id, event]));
  }
  socket.send(JSON.stringify(["EOSE", id]));
}

/** Answers WebSocket connections to `RELAY_PATH`; every other upgrade (hot reload) is left alone. */
export function mockRelay(httpServer, delay) {
  const relay = new WebSocketServer({ noServer: true });
  httpServer?.on("upgrade", (request, socket, head) => {
    if (request.url !== RELAY_PATH) return;
    relay.handleUpgrade(request, socket, head, (client) => {
      client.on("message", (data) => setTimeout(() => answer(client, data), delay));
    });
  });
}
