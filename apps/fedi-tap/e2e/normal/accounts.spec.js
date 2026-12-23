import { expect, test } from "@playwright/test";
import {
  action,
  addAccount,
  expectSignedIn,
  expectView,
  lane,
  laneAction,
  mockUrl,
  openAccounts,
  openLink,
  resetMock,
  signIn,
} from "../helpers.js";

test.beforeEach(({ page }) => resetMock(page));

/** Marks the saved account of a user as needing to connect again, as an ended session would. */
const endSession = (page, user) =>
  page.evaluate((name) => {
    const key = Object.keys(localStorage).find((item) => localStorage[item].includes('"accounts"'));
    const store = JSON.parse(localStorage[key]);
    for (const account of Object.values(store.accounts)) {
      if (account.handle.startsWith(`${name}@`)) account.needsReauth = true;
    }
    localStorage[key] = JSON.stringify(store);
  }, user);

test("adds a second account in Settings and removes one", async ({ page }) => {
  await signIn(page, "alice");
  // The mark stays, and Settings is at the end of the header.
  await expect(page.locator("header a")).toHaveCount(1);
  await openAccounts(page);
  await expect(page.locator("#account-list li")).toHaveCount(1);
  await expect(page.locator("#account-list button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#account-settings")).toBeFocused();

  await addAccount(page, "shorty");
  await openAccounts(page);
  await expect(page.locator("#account-list li")).toHaveCount(2);
  await page.getByRole("button", { name: /^Remove shorty@/ }).click();
  // The question replaces the account's row; no second dialog opens.
  await expect(page.locator("#remove-text")).toContainText("shorty@localhost");
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await page.click("#remove-cancel");
  await expect(page.getByRole("button", { name: /^Remove shorty@/ })).toBeFocused();
  await page.getByRole("button", { name: /^Remove shorty@/ }).click();
  await page.click("#remove-confirm");
  await expect(page.locator("#account-list li")).toHaveCount(1);
  await page.click("#sheet-done");
  await expect(page.locator("#account-settings")).toBeFocused();
});

test("the button at the top right closes Settings like Done", async ({ page }) => {
  await signIn(page, "alice");
  await openAccounts(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#accounts-sheet")).toHaveJSProperty("open", false);
  await expect(page.locator("#account-settings")).toBeFocused();
});

test("nothing in Settings switches accounts, and there is no header switcher", async ({ page }) => {
  await signIn(page, "alice");
  await addAccount(page, "mario");
  await expect(page.locator("#account-active, #account-more, .others")).toHaveCount(0);
  await openAccounts(page);
  // The accounts are listed in the order they were connected, as plain rows with Remove.
  await expect(page.locator("#account-list .pick")).toHaveCount(2);
  await expect(page.locator("#account-list .pick").first()).toContainText("alice");
  await expect(page.locator("#account-list .pick").last()).toContainText("mario");
  await expect(page.locator("#account-list .pick button")).toHaveCount(0);
});

test("every account has its own row under a post, with its own state", async ({ page }) => {
  await signIn(page, "alice");
  await addAccount(page, "mario");
  await openLink(page, "/notes/1");
  await expect(lane(page, "alice")).toBeVisible();
  await expect(lane(page, "mario")).toBeVisible();
  // With several accounts each row is named by its account.
  await expect(lane(page, "alice").locator("legend")).toContainText("alice");
  await expect(lane(page, "mario").locator("legend")).toContainText("mario");

  await laneAction(page, "alice", "Like").click();
  await expect(laneAction(page, "alice", "Like")).toHaveAttribute("aria-pressed", "true");
  await expect(laneAction(page, "mario", "Like")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#action-status")).toContainText("Liked as @alice@");

  await laneAction(page, "mario", "Like").click();
  await expect(laneAction(page, "mario", "Like")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#action-status")).toContainText("Liked as @mario@");
  // Each account undoes only its own.
  await laneAction(page, "alice", "Like").click();
  await expect(laneAction(page, "alice", "Like")).toHaveAttribute("aria-pressed", "false");
  await expect(laneAction(page, "mario", "Like")).toHaveAttribute("aria-pressed", "true");
});

test("a reply opens under the account whose Reply was pressed, and stays that account's", async ({
  page,
}) => {
  await signIn(page, "alice");
  await addAccount(page, "mario");
  await openLink(page, "/notes/1");
  await laneAction(page, "alice", "Reply").click();
  await expect(lane(page, "alice").locator("#reply-form")).toBeVisible();
  await expect(lane(page, "mario").locator("#reply-form")).toHaveCount(0);
  await page.fill("#reply-text", "From alice");

  // Another account's form opens empty; alice's words wait for her.
  await laneAction(page, "mario", "Reply").click();
  await expect(lane(page, "mario").locator("#reply-form")).toBeVisible();
  await expect(lane(page, "alice").locator("#reply-form")).toHaveCount(0);
  await expect(page.locator("#reply-text")).toHaveValue("");
  await laneAction(page, "alice", "Reply").click();
  await expect(page.locator("#reply-text")).toHaveValue("From alice");
});

test("an account whose session ended while the link opened gets its own card, the rest carry on", async ({
  page,
}) => {
  await signIn(page, "alice");
  // `gone`'s token is rejected right after sign-in.
  await addAccount(page, "gone");
  await openLink(page, "/notes/1");
  await expect(laneAction(page, "alice", "Like")).toBeVisible();
  await expect(lane(page, "gone").locator("[data-reauth]")).toBeVisible();
  await expect(laneAction(page, "gone", "Like")).toHaveCount(0);
  await expect(page.locator("#account-settings")).toHaveAccessibleName(/needs reconnecting/);
});

test("an account added while a link is open gets its row when the link is opened again", async ({
  page,
}) => {
  await signIn(page, "alice");
  await page.fill("#post-url", mockUrl(page, "/notes/3"));
  await page.click("#open-link");
  await expect(page.locator("#target-card")).toBeVisible();
  await addAccount(page, "mario");
  await page.fill("#post-url", mockUrl(page, "/notes/3"));
  await page.click("#open-link");
  await expect(page.locator("#target-card")).toBeVisible();
  await expect(lane(page, "alice")).toBeVisible();
  await expect(lane(page, "mario")).toBeVisible();
});

test("the Settings avatars show the account's photo, and letters when there is none", async ({
  page,
}) => {
  await signIn(page, "alice");
  await openAccounts(page);
  await expect(page.locator("#account-list .pick img").first()).toBeVisible();
  await page.keyboard.press("Escape");
  // No photo, and a photo that can't be loaded.
  for (const user of ["shorty", "erin"]) {
    await addAccount(page, user);
    await openAccounts(page);
    const row = page.locator(`#account-list .pick:has-text("${user}")`);
    await expect(row.locator("img:visible")).toHaveCount(0);
    await expect(row.locator(".avatar")).toContainText(user[0].toUpperCase());
    await page.keyboard.press("Escape");
  }
});

test("an account that needs reconnecting is marked, and has its own card", async ({ page }) => {
  await signIn(page, "alice");
  await addAccount(page, "shorty");
  await endSession(page, "alice");
  await page.reload();
  await expect(page.locator("#account-settings")).toHaveAccessibleName(/needs reconnecting/);
  // Above the link field, a card for that account only; the other account still opens links.
  await expect(page.locator("[data-reauth]")).toHaveCount(1);
  await expect(page.locator("[data-reauth]")).toContainText("alice@");
  await openAccounts(page);
  await expect(page.locator("#account-list .pick:has-text('alice')")).toContainText(
    "Needs reconnecting",
  );
  await page.keyboard.press("Escape");
  await openLink(page, "/notes/3");
  // Under the post, the card takes the place of that account's actions.
  await expect(lane(page, "alice").locator("[data-reauth]")).toBeVisible();
  await expect(laneAction(page, "alice", "Like")).toHaveCount(0);
  await expect(laneAction(page, "shorty", "Like")).toBeVisible();
});

test("with large text the header and the rows wrap without scrolling sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await signIn(page, "alice");
  for (const user of ["mario", "erin", "shorty", "flaky"]) await addAccount(page, user);
  await page.evaluate(() => document.documentElement.style.setProperty("font-size", "200%"));
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);
  await openAccounts(page);
  expect(await overflow()).toBeLessThanOrEqual(0);
  expect(
    await page.locator("#accounts-sheet").evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThanOrEqual(0);
  await page.keyboard.press("Escape");
  await openLink(page, "/notes/1");
  expect(await overflow()).toBeLessThanOrEqual(0);
  await expect(action(page, "Like").first()).toBeVisible();
});

test("an account whose first token is rejected renews it and carries on", async ({ page }) => {
  await signIn(page, "flaky");
  await page.fill("#post-url", mockUrl(page, "/notes/3"));
  await page.click("#open-link");
  await expect(page.locator("#target-card")).toBeVisible();
  await expectSignedIn(page);
});

test("removing the last account closes the sheet and signs out", async ({ page }) => {
  await signIn(page, "alice");
  await openAccounts(page);
  await page.getByRole("button", { name: /^Remove alice@/ }).click();
  await page.click("#remove-confirm");
  await expectView(page, "signed-out");
  await expect(page.locator("#accounts-sheet")).toHaveJSProperty("open", false);
});

test("another tab sees accounts that are added and removed", async ({ context, page }) => {
  const other = await context.newPage();
  await other.goto("/");
  await expect(other.locator("#account-input")).toBeVisible();

  await signIn(page, "alice");
  await expectSignedIn(other);

  await openAccounts(other);
  await other.getByRole("button", { name: /^Remove alice@/ }).click();
  await other.click("#remove-confirm");
  await expectView(other, "signed-out");
  await expectView(page, "signed-out");
});

/** Opens Settings and waits for the first account's photo, then closes it again. */
async function expectPhoto(page) {
  await openAccounts(page);
  await expect(page.locator("#account-list .pick img").first()).toBeVisible();
  await page.keyboard.press("Escape");
}

/** Changes the one saved account, as an older release or a changed server would leave it. */
const editSaved = (page, edit) =>
  page.evaluate(`(() => {
    const key = Object.keys(localStorage).find((name) => localStorage[name].includes('"accounts"'));
    const store = JSON.parse(localStorage[key]);
    for (const account of Object.values(store.accounts)) (${edit})(account);
    localStorage[key] = JSON.stringify(store);
  })()`);

const savedAccount = (page) =>
  page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => localStorage[name].includes('"accounts"'));
    return Object.values(JSON.parse(localStorage[key]).accounts)[0];
  });

test("an account saved without a photo or links gets them on the next open", async ({ page }) => {
  await signIn(page, "alice");
  await editSaved(page, (account) => {
    delete account.avatar;
    delete account.intents;
    delete account.refreshed;
  });
  await page.reload();
  await expectPhoto(page);
  await expect.poll(async () => (await savedAccount(page)).refreshed?.version).toBe(3);
  expect((await savedAccount(page)).intents).toHaveProperty("like");
});

test("a photo that fails to load is looked up again", async ({ page }) => {
  await signIn(page, "alice");
  await editSaved(page, (account) => {
    account.avatar = new URL("/avatars/moved.svg", account.actor).href;
  });
  await page.reload();
  await expectPhoto(page);
  expect((await savedAccount(page)).avatar).toContain("/avatars/alice.svg");
});

test("a refresh under a shared post shows the photo and leaves the buttons where they are", async ({
  page,
}) => {
  await signIn(page, "alice");
  await editSaved(page, (account) => {
    delete account.avatar;
    delete account.intents;
    delete account.refreshed;
  });
  // Hold the profile back until the post is on screen.
  let release;
  const held = new Promise((done) => {
    release = done;
  });
  await page.route("**/users/alice", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/1"))}`);
  await expect(page.locator("#target-card")).toBeVisible();
  const serverLinks = page.getByRole("link", { name: /Like/ });
  await expect(serverLinks).toHaveCount(0);
  release();
  await expectPhoto(page);
  await expect(serverLinks).toHaveCount(0);
  await page.reload();
  await expect(serverLinks).toHaveCount(1);
});
