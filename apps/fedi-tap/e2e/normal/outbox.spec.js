import { expect, test } from "@playwright/test";
import { expectView, mockUrl, openLink, resetMock, signIn } from "../helpers.js";

test.beforeEach(({ page }) => resetMock(page));

// Zed has three posts on the mock: the ActivityPub outbox lists two a page, so there is a second page.
async function listPosts(page) {
  await openLink(page, "/users/zed");
  await page.click("#outbox > summary");
  await expect(page.locator("#outbox-list > li")).toHaveCount(2);
}

test("a profile's recent posts are listed, a page at a time, and each opens", async ({ page }) => {
  await signIn(page, "alice");
  await listPosts(page);
  await expect(page.locator("#outbox")).toHaveJSProperty("open", true);
  await page.click("#more-outbox");
  await expect(page.locator("#outbox-list > li")).toHaveCount(3);
  await expect(page.locator("#more-outbox")).toHaveCount(0);

  await page
    .locator("#outbox-list > li", { hasText: "followers-only" })
    .getByRole("button", { name: "Open" })
    .click();
  await expect(page.locator("#target-excerpt")).toContainText("followers-only");
  await expect(page.locator("#post-url")).toHaveValue(mockUrl(page, "/notes/4"));
  await expectView(page, "loaded");
  // The posts of the author, now under a post.
  await expect(page.locator("#outbox > summary")).toBeVisible();
  await expect(page.locator("#outbox")).toHaveJSProperty("open", false);
  await expect(page.locator("#outbox-list")).toHaveCount(0);
});

test("the list can be hidden and shown again without asking the server", async ({ page }) => {
  await signIn(page, "alice");
  await listPosts(page);
  await page.click("#outbox > summary");
  await expect(page.locator("#outbox-list")).toBeHidden();
  await page.click("#outbox > summary");
  await expect(page.locator("#outbox-list > li")).toHaveCount(2);
});

test("a Mastodon account lists the posts through its own API", async ({ page }) => {
  await signIn(page, "mario");
  await openLink(page, "/users/zed");
  await page.click("#outbox > summary");
  await expect(page.locator("#outbox-list > li")).toHaveCount(3);
});

test("a handle opens the profile it names", async ({ page }) => {
  await signIn(page, "alice");
  const profile = mockUrl(page, "/users/zed");
  await page.route("https://zed.example/.well-known/webfinger*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/jrd+json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        links: [{ rel: "self", type: "application/activity+json", href: profile }],
      }),
    }),
  );
  await page.fill("#post-url", "@zed@zed.example");
  await page.click("#open-link");
  await expect(page.locator("#target-name")).toHaveText("Zed Remote");
  await expect(page.locator("#post-url")).toHaveValue(profile);
});

test("a handle the server doesn't know says so", async ({ page }) => {
  await signIn(page, "alice");
  await page.route("https://nobody.example/.well-known/webfinger*", (route) =>
    route.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "{}" }),
  );
  await page.fill("#post-url", "@x@nobody.example");
  await page.click("#open-link");
  await expect(page.locator("#lookup-error")).toBeVisible();
  await expect(page.locator("#target-card")).toHaveCount(0);
});
