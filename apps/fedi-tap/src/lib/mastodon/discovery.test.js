import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeFetch, reply } from "../../test-helpers.js";
import { limitsFrom, readLimits } from "./discovery.js";

const ORIGIN = "https://home.example";

afterEach(() => vi.unstubAllGlobals());

describe("limitsFrom", () => {
  it("reads what a v2 instance record states", () => {
    expect(
      limitsFrom({
        configuration: {
          statuses: {
            max_characters: 5000,
            max_media_attachments: 6,
            characters_reserved_per_url: 23,
          },
          media_attachments: {
            image_size_limit: 16777216,
            supported_mime_types: ["image/png", "video/mp4", "image/webp", "audio/ogg"],
          },
        },
      }),
    ).toEqual({
      characters: 5000,
      images: 6,
      urlLength: 23,
      imageBytes: 16777216,
      mimeTypes: ["image/png", "image/webp"],
    });
  });

  it("reads the older field Pleroma and others use", () => {
    expect(limitsFrom({ max_toot_chars: 5000 })).toEqual({ characters: 5000 });
  });

  it("keeps only what is a sane whole number, and says nothing when nothing is stated", () => {
    expect(limitsFrom({ configuration: { statuses: { max_characters: "lots" } } })).toBeUndefined();
    expect(limitsFrom({ max_toot_chars: -1 })).toBeUndefined();
    expect(limitsFrom({ max_toot_chars: 1e12 })).toBeUndefined();
    expect(limitsFrom({})).toBeUndefined();
    expect(limitsFrom(null)).toBeUndefined();
  });
});

describe("readLimits", () => {
  const record = { configuration: { statuses: { max_characters: 300 } } };

  it("reads the v2 record first", async () => {
    const fetch = fakeFetch({ [`GET ${ORIGIN}/api/v2/instance`]: record });
    vi.stubGlobal("fetch", fetch);
    expect(await readLimits(ORIGIN)).toEqual({ characters: 300 });
    expect(fetch.calls).toHaveLength(1);
  });

  it("falls back to v1 when v2 is missing or states nothing", async () => {
    const fetch = fakeFetch({
      [`GET ${ORIGIN}/api/v2/instance`]: reply(404, {}),
      [`GET ${ORIGIN}/api/v1/instance`]: { max_toot_chars: 800 },
    });
    vi.stubGlobal("fetch", fetch);
    expect(await readLimits(ORIGIN)).toEqual({ characters: 800 });
  });

  it("never fails: a server that is down, or states nothing, gives none", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await readLimits(ORIGIN)).toBeUndefined();
    vi.stubGlobal("fetch", fakeFetch({ [`GET ${ORIGIN}/api/v2/instance`]: {} }));
    expect(await readLimits(ORIGIN)).toBeUndefined();
  });

  it("ignores an answer that came from another origin", async () => {
    vi.stubGlobal("fetch", async () => {
      const response = new Response(JSON.stringify(record), { status: 200 });
      Object.defineProperty(response, "url", { value: "https://elsewhere.example/api" });
      return response;
    });
    expect(await readLimits(ORIGIN)).toBeUndefined();
  });
});
