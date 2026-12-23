import { expect, test } from "@playwright/test";
import { expectView, mockUrl, resetMock, signIn } from "../helpers.js";

test.beforeEach(({ page }) => resetMock(page));

const probe = (page, id) => page.locator(`[data-probe="${id}"]`);

test("the debug page shows what each discovery route found", async ({ page }) => {
  await page.goto("/");
  await expectView(page, "signed-out");
  const link = mockUrl(page, "/site/post-fedi/");
  await page.goto(`/?debug&url=${encodeURIComponent(link)}`);
  await expect(probe(page, "activitypub")).toHaveAttribute("data-state", "failed");
  await expect(probe(page, "head-link")).toHaveAttribute("data-state", "found");
  await expect(probe(page, "atproto-page")).toHaveAttribute("data-state", "nothing");
  await expect(probe(page, "preview")).toHaveAttribute("data-state", "found");
  await expect(probe(page, "head-link")).toContainText(`GET ${link}`);
});

test("with an account, its server is asked too, from the footer's link", async ({ page }) => {
  await signIn(page, "alice");
  await page.fill("#post-url", mockUrl(page, "/notes/1"));
  await page.click("#debug-link");
  await expect(page.locator("[data-probe^=account-]")).toHaveAttribute("data-state", "found");
});
