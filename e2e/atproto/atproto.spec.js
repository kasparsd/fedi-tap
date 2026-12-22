import { expect, test } from "@playwright/test";
import {
  action,
  expectSignedIn,
  expectView,
  mockUrl,
  openAccounts,
  openLink,
  problem,
  resetMock,
  SIGNED_IN_LINK,
} from "../helpers.js";

// Bluesky and its WordPress plugin, against the mock server's PDS (tools/mock-atproto.js, reached by the
// page at 127.0.0.1 as its own server) and the AppView it answers for on the page's own origin.

const records = (page) =>
  page.evaluate(() => fetch("/_dev/atproto-records").then((response) => response.json()));

/** Signs in with a handle through the mock's authorization page. */
async function signInWithHandle(page, handle, { from = "/", ready = SIGNED_IN_LINK } = {}) {
  await page.goto(from);
  await page.fill("#account-input", handle);
  await Promise.all([page.waitForURL(/oauth\/atproto-authorize/), page.click("#continue")]);
  await page.click("button[value=approve]");
  await page.waitForSelector(ready, { timeout: 30000 });
}

/** The account is in the Settings dialog's list (which is closed again). */
async function expectListed(page, name) {
  await openAccounts(page);
  await expect(page.locator("#account-list")).toContainText(name);
  await page.click("#sheet-done");
}

const tab = (page, name) => page.getByRole("tab", { name });

test.describe("atproto", () => {
  test.beforeEach(({ page }) => resetMock(page));

  test("a handle signs in, and a Bluesky post opens and can be liked and unliked", async ({
    page,
  }) => {
    await signInWithHandle(page, "@alice.test");
    await expectSignedIn(page);
    await expectListed(page, "alice");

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

  test("a reply names the post it answers, and a mention is a facet", async ({ page }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/profile/alice.test/post/3kpostaaaaaaa");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "Thanks @alice.test, see https://example.com/more.");
    // Bluesky has one visibility.
    await expect(page.locator("#reply-send")).toBeEnabled();
    await page.selectOption("#reply-language", "lv");
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    const [created] = await records(page);
    expect(created).toMatchObject({
      collection: "app.bsky.feed.post",
      record: {
        text: "Thanks @alice.test, see https://example.com/more.",
        langs: ["lv"],
        reply: {
          root: { uri: expect.stringContaining("/app.bsky.feed.post/3kpostaaaaaaa") },
          parent: { uri: expect.stringContaining("/app.bsky.feed.post/3kpostaaaaaaa") },
        },
      },
    });
    expect(created.record.facets.map((facet) => facet.features[0].$type)).toEqual([
      "app.bsky.richtext.facet#mention",
      "app.bsky.richtext.facet#link",
    ]);
    expect(created.record.facets[1].features[0].uri).toBe("https://example.com/more");
  });

  test("a new post counts 300 characters, and goes out with an image", async ({ page }) => {
    await signInWithHandle(page, "@alice.test");
    await tab(page, "Post").click();
    await expect(page.locator("#post-add-image")).toBeEnabled();
    await page.fill("#post-text", "x".repeat(301));
    await expect(page.locator("#post-send")).toBeDisabled();
    await page.fill("#post-text", "A picture #fedi");
    await page.setInputFiles("#post-file", {
      name: "dot.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
        "base64",
      ),
    });
    await page.getByLabel("Description of image 1").fill("A dot");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @alice.test");
    const [created] = await records(page);
    expect(created.record.embed).toMatchObject({
      $type: "app.bsky.embed.images",
      images: [{ alt: "A dot", image: { mimeType: "image/png" } }],
    });
    expect(created.record.facets[0].features[0]).toEqual({
      $type: "app.bsky.richtext.facet#tag",
      tag: "fedi",
    });
  });

  test("a bare handle signs in once the Fediverse says it isn't a server", async ({ page }) => {
    await signInWithHandle(page, "alice.test");
    await expectSignedIn(page);
    await expectListed(page, "alice");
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

  test("a page the browser may not read is found by Bluesky's card service", async ({ page }) => {
    await signInWithHandle(page, "@alice.test");
    // The mock's other host name: another origin, so the page's lack of CORS headers counts.
    const address = new URL(mockUrl(page, "/site/post-blocked/"));
    address.hostname = `pds.${address.hostname}`;
    await page.fill("#post-url", address.href);
    await page.click("#open-link");
    await expect(page.locator("#target-excerpt")).toHaveText("Hello from the mock Bluesky.");
  });

  test("a front page that names its publication opens the account that publishes it", async ({
    page,
  }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/site/home-both/");
    await expect(page.locator("#target-name")).toHaveText("Alice");
    await expect(action(page, "Follow")).toBeVisible();
  });

  test("a document never shared on Bluesky opens its author, saying why", async ({ page }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/site/post-unshared/");
    await expect(page.locator("#target-notice")).toContainText("No Bluesky post was found");
    await expect(page.locator("#target-name")).toHaveText("Alice");
    await expect(action(page, "Follow")).toBeEnabled();
  });

  for (const name of ["post-fedi", "post-plain"]) {
    test(`${name} has no Bluesky post to open`, async ({ page }) => {
      await signInWithHandle(page, "@alice.test");
      await page.fill("#post-url", mockUrl(page, `/site/${name}/`));
      await page.click("#open-link");
      await expect(problem(page, "lookup")).toBeVisible();
    });
  }

  test("more from the author lists their posts, and one opens", async ({ page }) => {
    await signInWithHandle(page, "@bob.test");
    await openLink(page, "/profile/alice.test");
    await page.getByText("More from @alice.test").click();
    await page.getByRole("button", { name: "Open: Hello from the mock Bluesky." }).click();
    await expect(page.locator("#target-excerpt")).toHaveText("Hello from the mock Bluesky.");
  });

  test("an author with no posts says so where the list would be", async ({ page }) => {
    await signInWithHandle(page, "@alice.test");
    await openLink(page, "/profile/bob.test");
    await page.getByText("More from @bob.test").click();
    await expect(page.locator("#outbox-empty")).toHaveText("No posts to show.");
  });

  test("a Bluesky handle opens its profile, ready to follow", async ({ page }) => {
    await signInWithHandle(page, "@bob.test");
    await page.fill("#post-url", "@alice.test");
    await page.click("#open-link");
    await expect(page.locator("#target-name")).toHaveText("Alice");
    await expect(action(page, "Follow")).toBeEnabled();
    await action(page, "Follow").click();
    await expect(action(page, "Follow")).toContainText("Following");
    await expect(page.getByText("Followed as @bob.test.").first()).toBeAttached();
  });
});
