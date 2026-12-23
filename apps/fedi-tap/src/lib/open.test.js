import { describe, expect, it, vi } from "vitest";
import { openLink } from "./open.js";
import { Problem, sessionEnded } from "./problem.js";

const shared = "https://www.site.example/post";
const canonical = "https://site.example/post";
const missing = new Problem("Couldn’t open this link", "Not found.");

describe("openLink", () => {
  it("returns what the server opened, without asking the link", async () => {
    const canonicalOf = vi.fn();
    expect(await openLink(shared, async () => "post", canonicalOf)).toBe("post");
    expect(canonicalOf).not.toHaveBeenCalled();
  });

  it("retries with the address the link names itself by", async () => {
    const resolve = vi.fn(async (href) => {
      if (href === shared) throw missing;
      return href;
    });
    expect(await openLink(shared, resolve, async () => canonical)).toBe(canonical);
    expect(resolve.mock.calls.map(([href]) => href)).toEqual([shared, canonical]);
  });

  it("reports the first failure when the link names itself the same, or can't be read", async () => {
    const resolve = async () => {
      throw missing;
    };
    await expect(openLink(shared, resolve, async () => shared)).rejects.toBe(missing);
    await expect(
      openLink(shared, resolve, async () => {
        throw new Error("blocked");
      }),
    ).rejects.toBe(missing);
  });

  it("reports the first failure when the server fails on the named address too", async () => {
    const other = new Problem("Other", "Also failed.");
    const resolve = async (href) => {
      throw href === shared ? missing : other;
    };
    await expect(openLink(shared, resolve, async () => canonical)).rejects.toBe(missing);
  });

  it("does not look further when the session ended or the lookup was cancelled", async () => {
    const canonicalOf = vi.fn();
    const ended = sessionEnded({ handle: "me@home.example", actor: "https://home.example/me" });
    await expect(openLink(shared, async () => Promise.reject(ended), canonicalOf)).rejects.toBe(
      ended,
    );
    const aborted = new DOMException("aborted", "AbortError");
    await expect(openLink(shared, async () => Promise.reject(aborted), canonicalOf)).rejects.toBe(
      aborted,
    );
    expect(canonicalOf).not.toHaveBeenCalled();
  });
});
