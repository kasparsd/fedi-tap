import { expect, test } from "@playwright/test";
import {
  action,
  expectSignedIn,
  mockUrl,
  openAccounts,
  openLink,
  resetMock,
  signIn,
} from "../helpers.js";

// "mario" is a Mastodon-API account on the mock; "gone" is one whose token is rejected after sign-in.
test.beforeEach(({ page }) => resetMock(page));

test("signs in to a Mastodon-API server and acts on a post", async ({ page }) => {
  await signIn(page, "mario");
  await expectSignedIn(page);
  await openLink(page, "/notes/1");
  await action(page, "Like").click();
  await expect(action(page, "Like")).toHaveAttribute("aria-pressed", "true");
  await action(page, "Like").click();
  await expect(action(page, "Like")).toHaveAttribute("aria-pressed", "false");
});

test("a rejected token asks to sign in again", async ({ page }) => {
  await signIn(page, "gone");
  await page.fill("#post-url", mockUrl(page, "/notes/1"));
  await page.click("#open-link");
  await expect(page.locator("[data-reauth]")).toBeVisible();
  await expect(page.locator("[data-reauth] [role=alert]")).toBeVisible();
});

test("a Mastodon-style server offers only Open on its own site", async ({ page }) => {
  await signIn(page, "mario");
  await openLink(page, "/notes/1");
  await expect(page.locator("[data-server-links] a")).toHaveCount(1);
  await expect(page.locator("[data-server-links] [data-intent=open]")).toBeVisible();
  await action(page, "Reply").click();
  await expect(page.locator("#reply-form a")).toHaveCount(0);
});

// The mock forgets registered apps when reset, as a restarted server would.
test("reconnecting works after the server forgot the app", async ({ page }) => {
  await signIn(page, "mario");
  const savedApp = () =>
    page.evaluate(() =>
      Object.values(JSON.parse(localStorage.getItem("feditap.accounts:/")).clients),
    );
  const [before] = await savedApp();
  await resetMock(page);
  await page.goto("/");
  await page.fill("#post-url", mockUrl(page, "/notes/1"));
  await page.click("#open-link");
  await Promise.all([
    page.waitForURL(/oauth\/authorize/),
    page.click("[data-reauth] [data-action=reconnect]"),
  ]);
  await page.selectOption("select[name=user]", "mario");
  await Promise.all([
    page.waitForURL((url) => url.pathname === "/" && !url.search.includes("code=")),
    page.click("button[value=approve]"),
  ]);
  await expect(page.locator("#target-card")).toBeVisible();
  const [after] = await savedApp();
  expect(after.client_id).not.toBe(before.client_id);
});

test("removing the last account on a server deletes its app registration", async ({ page }) => {
  await signIn(page, "mario");
  await openAccounts(page);
  await page.getByRole("button", { name: /^Remove mario@/ }).click();
  await page.click("#remove-confirm");
  await expect(page.locator("#accounts-sheet")).toBeHidden();
  const clients = await page.evaluate(
    () => JSON.parse(localStorage.getItem("feditap.accounts:/")).clients,
  );
  expect(clients).toEqual({});
});
