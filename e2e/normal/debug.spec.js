import { expect, test } from "@playwright/test";
import { expectView, mockUrl, resetMock, signIn } from "../helpers.js";

test.beforeEach(({ page }) => resetMock(page));

const probe = (page, id) => page.locator(`[data-probe="${id}"]`);

test("signed out, the discovery traces are closed until asked for", async ({ page }) => {
  await page.goto("/");
  await expectView(page, "signed-out");
  const link = mockUrl(page, "/site/post-fedi/");
  await page.goto(`/?url=${encodeURIComponent(link)}`);
  await expect(page.locator("#discovery")).not.toHaveAttribute("open");
  await expect(page.locator("[data-probe]")).toHaveCount(0);
  await page.click("#discovery summary");
  await expect(probe(page, "activitypub")).toHaveAttribute("data-state", "failed");
  await expect(probe(page, "head-link")).toHaveAttribute("data-state", "found");
  await expect(probe(page, "atproto-page")).toHaveAttribute("data-state", "nothing");
  await expect(probe(page, "preview")).toHaveAttribute("data-state", "found");
  await expect(
    probe(page, "head-link").getByRole("button", { name: "Copy as curl" }).first(),
  ).toBeVisible();
  await expect(probe(page, "head-link")).toContainText(`GET ${link}`);
  await expect(probe(page, "head-link").locator("pre").nth(1)).toContainText("200 text/html");
});

test("with an account, its server is asked too, and ?debug opens the traces", async ({ page }) => {
  await signIn(page, "alice");
  await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/1"))}&debug`);
  await expect(page.locator("[data-probe^=account-]")).toHaveAttribute("data-state", "found");
});
