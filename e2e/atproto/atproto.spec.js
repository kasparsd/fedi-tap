import { expect, test } from "@playwright/test";
import { action, expectSignedIn, expectView, mockUrl, openLink, problem } from "../helpers.js";

// Bluesky and its WordPress plugin, against the mock server's PDS (tools/mock-atproto.js, reached by the
// page at 127.0.0.1 as its own server) and the AppView it answers for on the page's own origin.

const records = (page) =>
  page.evaluate(() => fetch("/_dev/atproto-records").then((response) => response.json()));

/** Signs in with a handle through the mock's authorization page. */
async function signInWithHandle(page, handle, { from = "/", ready = "#post-url" } = {}) {
  await page.goto(from);
  await page.fill("#account-input", handle);
  await Promise.all([page.waitForURL(/oauth\/atproto-authorize/), page.click("#continue")]);
  await page.click("button[value=approve]");
  await page.waitForSelector(ready, { timeout: 30000 });
}

test.describe("atproto", () => {
  test("a handle signs in, and a Bluesky post opens and can be liked and unliked", async ({
    page,
  }) => {
    await signInWithHandle(page, "@alice.test");
    await expectSignedIn(page);
    await expect(page.locator("#account-active")).toContainText("alice.test");

    await openLink(page, "/profile/alice.test/post/3kpostaaaaaaa");
    await expect(page.locator("#target-excerpt")).toHaveText("Hello from the mock Bluesky.");

    await action(page, "Like").click();
    await expect(action(page, "Like")).toHaveAttribute("aria-pressed", "true");
    expect(await records(page)).toMatchObject([
      {
        collection: "app.bsky.feed.like",
        record: {
          subject: { uri: expect.stringContaining("/app.bsky.feed.post/3kpostaaaaaaa") },
        },
      },
    ]);

    await action(page, "Like").click();
    await expect(action(page, "Like")).toHaveAttribute("aria-pressed", "false");
    expect(await records(page)).toEqual([]);
  });

  test("a bare handle signs in once the Fediverse says it isn't a server", async ({ page }) => {
    await signInWithHandle(page, "alice.test");
    await expectSignedIn(page);
    await expect(page.locator("#account-active")).toContainText("alice.test");
  });

  test("follow is a record of the author", async ({ page }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/profile/alice.test");
    await action(page, "Follow").click();
    await expect(action(page, "Follow")).toHaveAttribute("aria-pressed", "true");
    expect(await records(page)).toMatchObject([
      {
        collection: "app.bsky.graph.follow",
        record: { subject: expect.stringMatching(/^did:plc:a/) },
      },
    ]);
  });

  test("a blog post published with the ATmosphere plugin previews as its Bluesky post", async ({
    page,
  }) => {
    await page.goto("/");
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/site/post-atproto/"))}`);
    await expectView(page, "signed-out");
    await expect(page.locator("#preview #target-excerpt")).toHaveText(
      "Hello from the mock Bluesky.",
    );
    await expect(page.locator("#preview #target-link")).toHaveAttribute(
      "href",
      /\/site\/post-atproto\/$/,
    );
  });

  test("a signed-in account opens the blog post and likes the Bluesky post behind it", async ({
    page,
  }) => {
    await signInWithHandle(page, "@alice.test");
    await openLink(page, "/site/post-atproto/");
    await expect(page.locator("#target-excerpt")).toHaveText("Hello from the mock Bluesky.");
    await action(page, "Like").click();
    await expect(action(page, "Like")).toHaveAttribute("aria-pressed", "true");
  });

  // The same pages as in e2e/normal/links.spec.js, for an account on atproto.
  for (const name of ["post-atproto", "post-both", "post-document-only"]) {
    test(`${name} opens the Bluesky post it names`, async ({ page }) => {
      await signInWithHandle(page, "@alice.test");
      await openLink(page, `/site/${name}/`);
      await expect(page.locator("#target-excerpt")).toHaveText("Hello from the mock Bluesky.");
    });
  }

  test("a front page that names its publication opens the account that publishes it", async ({
    page,
  }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/site/home-both/");
    await expect(page.locator("#target-name")).toHaveText("Alice");
    await expect(action(page, "Follow")).toBeVisible();
  });

  for (const name of ["post-unshared", "post-fedi", "post-plain"]) {
    test(`${name} has no Bluesky post to open`, async ({ page }) => {
      await signInWithHandle(page, "@alice.test");
      await page.fill("#post-url", mockUrl(page, `/site/${name}/`));
      await page.click("#open-link");
      await expect(problem(page, "lookup")).toBeVisible();
    });
  }
});
