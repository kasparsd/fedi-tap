import { expect, test } from "@playwright/test";
import { addAccount, resetMock } from "../helpers.js";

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
    await page.waitForSelector("#post-url", { timeout: 30000 });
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

  test("a handle of the other network can be replaced for one account only", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    const fediverse = lane(page, "app.feditap-e2e.dev");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    await expect(fediverse.getByLabel(/Who is/)).toHaveCount(0);
    await bluesky.getByLabel("Who is @dana@social.example here?").fill("@dana.bsky.social");
    await expect(bluesky.getByLabel("Preview for @alice.test")).toHaveText(
      "Thanks @dana.bsky.social!",
    );
    await expect(fediverse.getByLabel("Preview for @alice")).toHaveText(
      "Thanks @dana@social.example!",
    );
    await expect(page.locator("#post-text")).toHaveValue("Thanks @dana@social.example!");
  });

  test("an account can customize its words and go back to the shared ones", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("Same words");
    await bluesky.getByRole("button", { name: "Customize for this account" }).click();
    await bluesky.locator("textarea").fill("Only here");
    await expect(page.locator("#post-text")).toHaveValue("Same words");
    await page.locator("#post-text").fill("Changed shared");
    await expect(bluesky.locator("textarea")).toHaveValue("Only here");
    await bluesky.getByRole("button", { name: "Use the shared words" }).click();
    await expect(bluesky.locator("textarea")).toHaveCount(0);
  });

  test("words over one account's limit are said so, and customizing fixes it", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    await page.locator("#post-text").fill("x".repeat(320));
    await expect(page.getByText(/Over the limit for @alice.test/)).toBeVisible();
    await expect(page.locator("#post-send")).toBeDisabled();
    await bluesky.getByRole("button", { name: "Customize for this account" }).click();
    await bluesky.locator("textarea").fill("short");
    await expect(page.getByText(/Over the limit for/)).toHaveCount(0);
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
    await bluesky.getByLabel("Who is @dana@social.example here?").fill("@dana.bsky.social");
    await expect(bluesky.getByRole("img", { name: "Needs attention" })).toHaveCount(0);
  });
});
