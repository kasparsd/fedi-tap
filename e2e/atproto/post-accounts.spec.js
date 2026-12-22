import { expect, test } from "@playwright/test";
import { addAccount, openLink, resetMock, SIGNED_IN_LINK } from "../helpers.js";

// The Post tab with a Bluesky and a Fediverse account: a box each, the same words by default, and
// handles that belong to the other network written differently.

const lane = (page, text) => page.locator("fieldset.lane[data-account]").filter({ hasText: text });

test.describe("post to several accounts", () => {
  test.beforeEach(async ({ page }) => {
    await resetMock(page);
    await page.goto("/");
    await page.fill("#account-input", "@alice.test");
    await Promise.all([page.waitForURL(/oauth\/atproto-authorize/), page.click("#continue")]);
    await page.click("button[value=approve]");
    await page.waitForSelector(SIGNED_IN_LINK, { timeout: 30000 });
    await addAccount(page, "alice");
    await page.getByRole("tab", { name: "Post" }).click();
  });

  test("one writing box at the top, and the accounts below opt in", async ({ page }) => {
    await expect(page.locator("textarea[name=text]")).toHaveCount(1);
    await expect(lane(page, "alice.test").getByRole("checkbox")).toBeChecked();
    await page.locator("#post-text").fill("Hello everyone");
    await expect(page.locator("#post-count")).toHaveText("14 of 300");
    await lane(page, "alice.test").getByRole("checkbox").uncheck();
    await expect(page.locator("#post-count")).toHaveText("14 characters");
  });

  const box = (page, text) => lane(page, text).locator("textarea");
  const customize = (page, text) => lane(page, text).getByRole("button", { name: "Customize" });
  const keepInSync = (page, text) => lane(page, text).getByRole("button", { name: "Keep in sync" });

  test("each account has the same box, locked to the post while kept in sync", async ({ page }) => {
    await page.locator("#post-text").fill("Hello everyone");
    await expect(box(page, "alice.test")).toHaveValue("Hello everyone");
    await expect(box(page, "alice.test")).toHaveJSProperty("readOnly", true);
    await expect(customize(page, "alice.test")).toBeVisible();
  });

  test("a handle of the other network can be replaced for one account only", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    await expect(lane(page, "app.feditap-e2e.dev").getByLabel(/^Mention @/)).toHaveCount(0);
    await bluesky.getByLabel("Mention @dana@social.example as").fill("@dana.bsky.social");
    await expect(box(page, "alice.test")).toHaveValue("Thanks @dana.bsky.social!");
    await expect(box(page, "app.feditap-e2e.dev")).toHaveValue("Thanks @dana@social.example!");
    await expect(page.locator("#post-text")).toHaveValue("Thanks @dana@social.example!");
  });

  test("a handle can be kept as plain text, or replaced with a link", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    await bluesky.getByRole("button", { name: "Keep as text" }).click();
    await expect(bluesky.getByRole("img", { name: "Needs attention" })).toHaveCount(0);
    await bluesky.getByLabel(/^Mention @/).fill("https://social.example/@dana");
    await expect(box(page, "alice.test")).toHaveValue("Thanks https://social.example/@dana!");
  });

  test("a person can be found on the account's network", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Thanks @bob@social.example!");
    await bluesky.getByRole("button", { name: "Find" }).click();
    await page.locator('#people-results [data-handle="@bob.test"]').click();
    await expect(page.locator("#people-sheet")).not.toBeVisible();
    await expect(box(page, "alice.test")).toHaveValue("Thanks @bob.test!");
  });

  test("people are suggested while a handle is typed", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    const field = bluesky.getByLabel("Mention @dana@social.example as");
    await field.pressSequentially("@bo");
    // The browser draws a datalist's choices itself, so the test reads them and types the one picked.
    const id = await field.getAttribute("list");
    await expect(page.locator(`datalist[id="${id}"] option[value="@bob.test"]`)).toHaveCount(1);
    await field.fill("@bob.test");
    await expect(box(page, "alice.test")).toHaveValue("Thanks @bob.test!");
  });

  test("typing a mention in the post suggests people and writes the one picked", async ({
    page,
  }) => {
    const post = page.locator("#post-text");
    await post.pressSequentially("Hi @bo");
    await expect(page.locator('#post-text-people [data-handle="@bob.test"]')).toBeVisible();
    await post.press("Enter");
    await expect(post).toHaveValue("Hi @bob.test ");
    await expect(page.locator("#post-text-people")).toHaveCount(0);
    await post.pressSequentially("and @bo");
    await page.locator('#post-text-people [data-handle="@bob.test"]').click();
    await expect(post).toHaveValue("Hi @bob.test and @bob.test ");
    await expect(post).toBeFocused();
  });

  test("an account can customize its words, pull the shared ones back, and keep in sync", async ({
    page,
  }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Hi @dana@social.example");
    await bluesky.getByLabel(/^Mention @/).fill("@dana.bsky.social");
    await customize(page, "alice.test").click();
    await expect(box(page, "alice.test")).toHaveJSProperty("readOnly", false);
    await box(page, "alice.test").fill("Only here");
    await page.locator("#post-text").fill("Hello @dana@social.example!");
    await expect(box(page, "alice.test")).toHaveValue("Only here");
    await expect(box(page, "app.feditap-e2e.dev")).toHaveValue("Hello @dana@social.example!");
    // Sync pulls the shared content in, with the handle chosen for this account, and stays customized.
    await bluesky.getByRole("button", { name: "Sync with the shared content" }).click();
    await expect(page.getByText(/the handles chosen for it are kept/)).toBeVisible();
    await bluesky.getByRole("button", { name: "Replace content" }).click();
    await expect(box(page, "alice.test")).toHaveValue("Hello @dana.bsky.social!");
    await expect(box(page, "alice.test")).toHaveJSProperty("readOnly", false);
    // Keep in sync locks it again, asking first when its words are its own.
    await box(page, "alice.test").fill("Mine again");
    await keepInSync(page, "alice.test").click();
    await bluesky.getByRole("button", { name: "Keep its own" }).click();
    await expect(box(page, "alice.test")).toHaveValue("Mine again");
    await keepInSync(page, "alice.test").click();
    await bluesky.getByRole("button", { name: "Use shared content" }).click();
    await expect(box(page, "alice.test")).toHaveValue("Hello @dana.bsky.social!");
    await expect(box(page, "alice.test")).toHaveJSProperty("readOnly", true);
  });

  test("words over one account's limit are said so, and its own words fix it", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("x".repeat(320));
    await expect(bluesky.locator(".issue")).toContainText("over the limit of 300");
    await expect(bluesky.getByRole("img", { name: "Needs attention" })).toBeVisible();
    await expect(page.locator("#post-send")).toBeDisabled();
    await customize(page, "alice.test").click();
    await box(page, "alice.test").fill("short");
    await expect(bluesky.locator(".issue")).toHaveCount(0);
    await expect(page.locator("#post-send")).toBeEnabled();
  });

  test("an account is flagged while a handle of another network has no counterpart", async ({
    page,
  }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    await expect(bluesky.getByRole("img", { name: "Needs attention" })).toBeVisible();
    await expect(bluesky.locator(".issue")).toContainText("@dana@social.example");
    await expect(
      lane(page, "app.feditap-e2e.dev").getByRole("img", { name: "Needs attention" }),
    ).toHaveCount(0);
    await bluesky.getByLabel("Mention @dana@social.example as").fill("@dana.bsky.social");
    await expect(bluesky.getByRole("img", { name: "Needs attention" })).toHaveCount(0);
  });

  test("a handle typed only into an account's own words is flagged until kept as text", async ({
    page,
  }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Hello");
    await customize(page, "alice.test").click();
    await box(page, "alice.test").fill("Thanks @dana@social.example!");
    await page.locator("#post-text").fill("Hello again");
    await expect(bluesky.locator(".issue")).toContainText("@dana@social.example");
  });

  test("a link of another network says so instead of offering another try", async ({ page }) => {
    await page.getByRole("tab", { name: "React" }).click();
    await openLink(page, "/notes/1");
    const bluesky = page.locator("fieldset[data-lane]").filter({ hasText: "alice.test" });
    await expect(bluesky.locator("[data-lane-elsewhere]")).toContainText("isn’t on Bluesky");
    await expect(bluesky.locator("button[data-action=retry]")).toHaveCount(0);
  });

  test("a Bluesky link the Fediverse server fails to load says so too", async ({ page }) => {
    // WordPress answers for a web page it can't read with an error that isn't "not found".
    await page.route("**/proxy", (route) => route.fulfill({ status: 502 }));
    await page.getByRole("tab", { name: "React" }).click();
    await openLink(page, "/profile/alice.test");
    const fediverse = page
      .locator("fieldset[data-lane]")
      .filter({ hasText: "app.feditap-e2e.dev" });
    await expect(fediverse.locator("[data-lane-elsewhere]")).toContainText(
      "isn’t on the Fediverse",
    );
    await expect(fediverse.locator("button[data-action=retry]")).toHaveCount(0);
  });

  test("the posted notice goes once the next post is being written", async ({ page }) => {
    await page.locator("#post-text").fill("Hello");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as");
    await page.locator("#post-text").fill("Next");
    await expect(page.locator("#post-status")).toBeEmpty();
  });

  test("a retry after a lost answer carries the same key, so it can't post twice", async ({
    page,
  }) => {
    await page.getByRole("tab", { name: "React" }).click();
    await addAccount(page, "mario");
    await page.getByRole("tab", { name: "Post" }).click();
    const keys = [];
    await page.route("**/api/v1/statuses", (route) => {
      keys.push(route.request().headers()["idempotency-key"]);
      return keys.length === 1 ? route.abort() : route.continue();
    });
    await page.locator("#post-text").fill("Hello everyone");
    await page.click("#post-send");
    await expect.poll(() => keys.length).toBe(1);
    await expect(lane(page, "alice.test").getByRole("checkbox")).not.toBeChecked();
    await page.click("#post-send");
    await expect.poll(() => keys.length).toBe(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
  });

  test("what was sent is still said when another account's session has ended", async ({ page }) => {
    await page.route("**/users/alice/outbox", (route) =>
      route.request().method() === "POST" ? route.fulfill({ status: 401 }) : route.continue(),
    );
    await page.route("**/oauth/token", (route) => route.fulfill({ status: 400, json: {} }));
    await page.locator("#post-text").fill("Hello everyone");
    await page.click("#post-send");
    await expect(page.locator("#post-error")).toContainText("Posted as @alice.test");
  });
});

test("removing a Bluesky account ends its session in this browser", async ({ page }) => {
  await resetMock(page);
  await page.goto("/");
  await page.fill("#account-input", "@alice.test");
  await Promise.all([page.waitForURL(/oauth\/atproto-authorize/), page.click("#continue")]);
  await page.click("button[value=approve]");
  await page.waitForSelector(SIGNED_IN_LINK, { timeout: 30000 });
  const sessions = () =>
    page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open("@atproto-oauth-client");
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const count = open.result.transaction("session").objectStore("session").count();
            count.onsuccess = () => {
              open.result.close();
              resolve(count.result);
            };
          };
        }),
    );
  expect(await sessions()).toBe(1);
  await page.getByRole("button", { name: "Settings" }).click();
  await page
    .getByRole("button", { name: /Remove/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(page.locator("#account-input")).toBeVisible();
  await expect.poll(sessions).toBe(0);
});
