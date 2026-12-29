import { neventEncode, npubEncode } from "nostr-tools/nip19";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { afterEach, describe, expect, it, vi } from "vitest";
import { previewNostrLink } from "./read.js";

const secret = generateSecretKey();
const pubkey = getPublicKey(secret);
const sign = (kind, content, tags = []) =>
  finalizeEvent({ kind, content, tags, created_at: 1_790_000_000 }, secret);
const profile = sign(0, JSON.stringify({ name: "Alice", about: "Hi" }));
const note = sign(1, "Hello from Nostr");

/** Relays that answer each request with what `stored(url)` holds for it. */
function relays(stored) {
  const asked = [];
  vi.stubGlobal(
    "WebSocket",
    class {
      constructor(url) {
        this.url = url;
        asked.push(url);
        queueMicrotask(() => this.onopen?.());
      }
      send(text) {
        const [, id, filter] = JSON.parse(text);
        const answer = (message) => this.onmessage?.({ data: JSON.stringify(message) });
        queueMicrotask(() => {
          for (const event of stored(this.url)) {
            const wanted =
              (!filter.ids || filter.ids.includes(event.id)) &&
              (!filter.kinds || filter.kinds.includes(event.kind));
            if (wanted) answer(["EVENT", id, event]);
          }
          answer(["EOSE", id]);
        });
      }
      close() {}
    },
  );
  return asked;
}

afterEach(() => vi.unstubAllGlobals());

describe("previewNostrLink", () => {
  it("shows a post with its author's name and short key", async () => {
    relays(() => [note, profile]);
    const target = await previewNostrLink(neventEncode({ id: note.id }));
    expect(target).toMatchObject({
      name: "Alice",
      excerpt: "Hello from Nostr",
      isActor: false,
      viewOnly: true,
    });
    expect(target.handle).toMatch(/^npub1.{7}….{4}$/);
  });

  it("refuses an event whose text was changed after signing", async () => {
    relays(() => [{ ...structuredClone(note), content: "Forged" }]);
    await expect(previewNostrLink(neventEncode({ id: note.id }))).rejects.toMatchObject({
      title: "Couldn’t find this post",
    });
  });

  it("looks on the author's own relays when the usual ones don't have the post", async () => {
    const list = sign(10002, "", [["r", "wss://own.example"]]);
    const asked = relays((url) => (url === "wss://own.example" ? [note] : [list, profile]));
    const target = await previewNostrLink(neventEncode({ id: note.id, author: pubkey }));
    expect(target.excerpt).toBe("Hello from Nostr");
    expect(asked).toContain("wss://own.example");
  });

  it("shows a profile", async () => {
    relays(() => [profile]);
    expect(await previewNostrLink(npubEncode(pubkey))).toMatchObject({
      isActor: true,
      excerpt: "Hi",
    });
  });

  it("says so when no relay can be reached", async () => {
    vi.stubGlobal(
      "WebSocket",
      class {
        constructor() {
          queueMicrotask(() => this.onerror?.());
        }
        close() {}
      },
    );
    await expect(previewNostrLink(npubEncode(pubkey))).rejects.toMatchObject({
      title: "Couldn’t open this link",
    });
  });
});
