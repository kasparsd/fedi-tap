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

  test("each account has a box, and typing in one fills the others", async ({ page }) => {
    const boxes = page.locator("fieldset.lane[data-account] textarea[id^=post-text]");
    await expect(boxes).toHaveCount(2);
    await boxes.first().fill("Hello everyone");
    await expect(boxes.nth(1)).toHaveValue("Hello everyone");
    await boxes.nth(1).fill("Hello again");
    await expect(boxes.first()).toHaveValue("Hello again");
  });

  test("a handle of the other network can be replaced for one account only", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    const fediverse = lane(page, "app.feditap-e2e.dev");
    await page.locator("#post-text").fill("Thanks @dana@social.example!");
    await expect(fediverse.getByLabel(/Use instead of/)).toHaveCount(0);
    await bluesky.getByLabel("Use instead of @dana@social.example").fill("@dana.bsky.social");
    await expect(bluesky.locator("textarea[id^=post-text]")).toHaveValue(
      "Thanks @dana.bsky.social!",
    );
    await expect(fediverse.locator("textarea[id^=post-text]")).toHaveValue(
      "Thanks @dana@social.example!",
    );
  });

  test("an account can customize its words and go back to the shared ones", async ({ page }) => {
    const bluesky = lane(page, "alice.test");
    const fediverse = lane(page, "app.feditap-e2e.dev");
    await page.locator("#post-text").fill("Same words");
    await bluesky.getByRole("button", { name: "Customize for this account" }).click();
    await bluesky.locator("textarea[id^=post-text]").fill("Only here");
    await expect(fediverse.locator("textarea[id^=post-text]")).toHaveValue("Same words");
    await bluesky.getByRole("button", { name: "Use the shared words" }).click();
    await expect(bluesky.locator("textarea[id^=post-text]")).toHaveValue("Same words");
  });
});
