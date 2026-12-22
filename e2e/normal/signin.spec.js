import { expect, test } from "@playwright/test";
import {
  expectConnected,
  expectSignedIn,
  expectView,
  mockUrl,
  openLink,
  problem,
  profileLink,
  resetMock,
  signIn,
} from "../helpers.js";

test.beforeEach(({ page }) => resetMock(page));

test.describe("signed out", () => {
  test("shows the sign-in form and offers the Shortcut", async ({ page }) => {
    await page.goto("/");
    await expectView(page, "signed-out");
    await expect(page.locator("#account-input")).toBeVisible();
    await expect(page.locator("#shortcut-card")).toBeVisible();
    await expect(page.locator("#shortcut-have")).toHaveCount(0);
  });

  test("Paste fills the account field and leaves connecting to the person", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");
    const address = page.url();
    const link = profileLink(page, "alice");
    await page.evaluate((text) => navigator.clipboard.writeText(` ${text}\n`), link);
    await page.click("#paste-account");
    await expect(page.locator("#account-input")).toHaveValue(link);
    await expect(page.locator("#continue")).toBeFocused();
    expect(page.url()).toBe(address);

    await page.evaluate(() => navigator.clipboard.writeText(""));
    await page.click("#paste-account");
    await expect(problem(page, "auth")).toBeVisible();
    await expect(page.locator("#account-input")).toHaveAttribute("aria-invalid", "true");
    await expect(page.locator("#account-input")).toHaveValue(link);
  });

  test("a handle that can't be found offers a profile link", async ({ page }) => {
    await page.goto("/");
    await page.fill("#account-input", "@nobody@localhost");
    await page.click("#continue");
    await expect(problem(page, "auth")).toContainText("nobody@localhost");
    await expect(page.locator("#account-input")).toHaveAttribute("aria-invalid", "true");
    await page.getByRole("button", { name: "Use profile link" }).click();
    await expect(page.locator("#account-input")).toHaveAttribute("type", "url");
  });

  test("a server without the API says so and points to help", async ({ page }) => {
    await page.goto("/_dev/");
    await page.evaluate(() => fetch("/_dev/api-off", { method: "POST" }));
    await page.goto("/");
    await page.fill("#account-input", profileLink(page, "alice"));
    await page.click("#continue");
    await expect(problem(page, "auth")).toBeVisible();
    await expect(page.locator("#error details a")).toHaveCount(1);
  });
});

test.describe("signing in", () => {
  test("signs in with a profile link and cleans up the address", async ({ page }) => {
    await signIn(page, "alice");
    await expectSignedIn(page);
    expect(page.url()).not.toMatch(/code=|state=|iss=/);
    await expectConnected(page, "alice");
  });

  test("a shared post is previewed before sign-in, with its actions off", async ({ page }) => {
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/1"))}`);
    await expectView(page, "signed-out");
    await expect(page.locator("#preview #target-card")).toBeVisible();
    await expect(page.locator("#preview #target-excerpt")).not.toBeEmpty();
    for (const action of ["like", "repost", "reply", "follow"]) {
      await expect(page.locator(`#preview [data-action=${action}]`)).toBeDisabled();
    }
  });

  test("a shared Bluesky post is previewed before sign-in", async ({ page }) => {
    await page.goto(
      `/?url=${encodeURIComponent(mockUrl(page, "/profile/alice.test/post/3kpostaaaaaaa"))}`,
    );
    await expectView(page, "signed-out");
    await expect(page.locator("#preview #target-excerpt")).toHaveText(
      "Hello from the mock Bluesky.",
    );
    await expect(page.locator("#preview #target-meta")).toContainText("@alice.test");
    await expect(page.locator("#preview [data-action=like]")).toBeDisabled();
  });

  test("a shared Bluesky profile is previewed, and an unknown one keeps the plain card", async ({
    page,
  }) => {
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/profile/alice.test"))}`);
    await expect(page.locator("#preview #target-excerpt")).toHaveText("Writes about the open web.");
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/profile/nobody.test"))}`);
    await expect(page.locator("#pending-link")).toBeVisible();
    await expect(page.locator("#preview")).toHaveCount(0);
  });

  test("a shared link that can't be read keeps the plain card", async ({ page }) => {
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/404"))}`);
    await expect(page.locator("#pending-link")).toHaveText(mockUrl(page, "/notes/404"));
    await expect(page.locator("#preview")).toHaveCount(0);
  });

  test("a shared link waits through sign-in and then opens", async ({ page }) => {
    await signIn(page, "alice", {
      from: `/?url=${encodeURIComponent(mockUrl(page, "/notes/1"))}`,
      ready: "#target-card",
    });
    await expectSignedIn(page);
    await expect(page.locator("#post-url")).toHaveValue(mockUrl(page, "/notes/1"));
    expect(page.url()).toContain("url=");
    expect(page.url()).not.toMatch(/code=|state=/);
  });

  test("the account the server authorizes is the one that is saved", async ({ page }) => {
    await signIn(page, "mismatch");
    await expectSignedIn(page);
    await expectConnected(page, "shorty");
  });

  test("a server name alone connects, with the server asking who signs in", async ({ page }) => {
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    await page.fill("#account-input", origin);
    await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#continue")]);
    await page.selectOption("select[name=user]", "mario");
    await Promise.all([
      page.waitForURL((url) => url.origin === origin && url.pathname === "/"),
      page.click("button[value=approve]"),
    ]);
    await expectSignedIn(page);
    await expectConnected(page, "mario");
  });

  test("a server that has the ActivityPub API signs in through it, from its name alone", async ({
    page,
  }) => {
    await page.goto("/_dev/");
    await page.evaluate(() => fetch("/_dev/cimd", { method: "POST" }));
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    await page.fill("#account-input", origin);
    await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#continue")]);
    await page.selectOption("select[name=user]", "alice");
    await Promise.all([
      page.waitForURL((url) => url.origin === origin && url.pathname === "/"),
      page.click("button[value=approve]"),
    ]);
    await expectSignedIn(page);
    await expectConnected(page, "alice");
    await openLink(page, "/notes/1");
  });

  test("the mock's approval page preselects the typed account and offers only ones that work", async ({
    page,
  }) => {
    await page.goto("/");
    const origin = new URL(page.url()).origin;
    const users = page.locator("select[name=user]");
    for (const [name, mastodonOffered] of [
      ["erin", false],
      ["mario", true],
    ]) {
      await page.goto("/");
      await page.fill("#account-input", `${origin}/users/${name}`);
      await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#continue")]);
      await expect(users).toHaveValue(name);
      await expect(users.locator('option[value="mario"]')).toHaveCount(mastodonOffered ? 1 : 0);
    }
  });

  test("popular servers are suggested as you type", async ({ page }) => {
    await page.goto("/");
    await page.fill("#account-input", "mastodon.");
    await expect(page.locator("#server-suggestions option").first()).toHaveAttribute(
      "value",
      "mastodon.social",
    );
    await page.fill("#account-input", "@me@fosst");
    await expect(page.locator("#server-suggestions option")).toHaveAttribute(
      "value",
      "@me@fosstodon.org",
    );
  });

  test("the Shortcut launch parameter is removed from the address", async ({ page }) => {
    await signIn(page, "alice");
    await page.goto("/?via=shortcut");
    await expect(page.locator("#post-url")).toBeVisible();
    expect(page.url()).not.toContain("via=");
  });
});

test.describe("unsupported", () => {
  test("damaged saved data offers a reset", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      localStorage.setItem(`feditap.accounts:${new URL("./", location.href).pathname}`, "{bad");
    });
    await page.reload();
    await expectView(page, "unsupported");
    await Promise.all([page.waitForEvent("load"), page.click("#reset-data")]);
    await expectView(page, "signed-out");
  });
});

test("a browser that can register links offers all four, closed", async ({ page }) => {
  await page.goto("/");
  const row = page.locator("#protocol-links");
  await expect(row).not.toHaveAttribute("open");
  await row.locator("summary").click();
  await expect(row.getByRole("button")).toHaveCount(4);
});

test("both setup options show on every device, closed", async ({ page }) => {
  await signIn(page, "alice");
  await expect(page.locator("#shortcut-card")).toBeVisible();
  for (const id of ["#shortcut-apple", "#shortcut-android"]) {
    await expect(page.locator(id)).toBeVisible();
    await expect(page.locator(id)).not.toHaveAttribute("open", "");
  }
  await page.locator("#shortcut-android summary").click();
  await expect(page.locator("#shortcut-android")).toContainText("Add to Home screen");
});

test("signed out, the link field stays and previews what is typed into it", async ({ page }) => {
  await page.goto("/");
  await expectView(page, "signed-out");
  await page.fill("#post-url", mockUrl(page, "/notes/1"));
  await page.click("#open-link");
  await expect(page.locator("#preview #target-excerpt")).not.toBeEmpty();
  await expect(page.locator("#post-url")).toHaveValue(/\/notes\/1$/);
  // Editing the link drops the preview that was for the old one.
  await page.fill("#post-url", mockUrl(page, "/notes/2"));
  await expect(page.locator("#preview")).toHaveCount(0);
  await expect(page.locator("#pending-card")).toHaveCount(0);
});
