import { expect, test } from "@playwright/test";
import { expectView, mockUrl, openLink, problem, resetMock, signIn } from "../helpers.js";

// What is behind a shared web address depends on the page: a post of its own network, or an ordinary web
// page that names what it is on the Fediverse or on atproto in its head (tools/mock-site.js). The table is
// the matrix: each page, and what it opens before sign-in and with a Fediverse account.

const NOTE = /share sheet shortcut/;
const BLUESKY = "Hello from the mock Bluesky.";

/** Where a page's preview, before sign-in, comes from: its ActivityPub object first, else its Bluesky post. */
const previews = [
  ["post-fedi", "#target-excerpt", NOTE],
  ["post-both", "#target-excerpt", NOTE],
  ["post-negotiated", "#target-excerpt", NOTE],
  ["post-atproto", "#target-excerpt", BLUESKY],
  ["post-document-only", "#target-excerpt", BLUESKY],
  ["author-fedi", "#target-name", "Dana Writer"],
  ["home-both", "#target-name", "Zed Remote"],
  ["post-unshared", "#target-notice", "No Bluesky post was found"],
];

/** Pages that open as nothing: a plain card keeps the link. */
const plain = ["post-plain", "post-nocors"];

test.describe("a web page before sign-in", () => {
  for (const [name, selector, text] of previews) {
    test(`${name} previews as what it names`, async ({ page }) => {
      await page.goto("/");
      await page.goto(`/?url=${encodeURIComponent(mockUrl(page, `/site/${name}/`))}`);
      await expectView(page, "signed-out");
      await expect(page.locator(`#preview ${selector}`)).toContainText(text);
    });
  }

  for (const name of plain) {
    test(`${name} keeps the plain card`, async ({ page }) => {
      await page.goto("/");
      // A page that doesn't allow others to read it is only unreadable from another origin: this server
      // by its address instead of its name.
      const origin = new URL(page.url()).origin;
      const site = name === "post-nocors" ? origin.replace("localhost", "127.0.0.1") : origin;
      await page.goto(`/?url=${encodeURIComponent(`${site}/site/${name}/`)}`);
      await expect(page.locator("#pending-link")).toBeVisible();
      await expect(page.locator("#preview")).toHaveCount(0);
    });
  }
});

test.describe("a web page with a Fediverse account", () => {
  test.beforeEach(async ({ page }) => {
    await resetMock(page);
    await signIn(page, "alice");
  });

  for (const name of ["post-fedi", "post-both", "post-negotiated"]) {
    test(`${name} opens the post it names`, async ({ page }) => {
      await openLink(page, `/site/${name}/`);
      await expect(page.locator("#target-excerpt")).toContainText(NOTE);
    });
  }

  test("a page that names only an atproto record can't be acted on, and offers to write about it", async ({
    page,
  }) => {
    await page.fill("#post-url", mockUrl(page, "/site/post-atproto/"));
    await page.click("#open-link");
    await expect(problem(page, "lookup")).toBeVisible();
  });
});
