import { test } from "@playwright/test";
import { addAccount, openLink, resetMock, signIn, openAccounts, laneAction } from "../helpers.js";
const D = "/tmp/claude-0/s/888505600800/scratchpad/review/";
test.use({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 });
async function shot(page, name) {
  for (const scheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: `${D}${name}-${scheme}.png`, fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 320, height: 874 });
  await page.screenshot({ path: `${D}${name}-320.png`, fullPage: true });
  await page.setViewportSize({ width: 402, height: 874 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await page.screenshot({ path: `${D}${name}-200.png`, fullPage: true });
  await page.evaluate(() => (document.documentElement.style.fontSize = ""));
}
test("shots", async ({ page }) => {
  test.setTimeout(120000);
  await resetMock(page);
  await page.goto("/");
  await page.waitForTimeout(500);
  await shot(page, "01-signedout");
  await signIn(page, "alice");
  await shot(page, "02-ready");
  await openLink(page, "/notes/1");
  await page.waitForTimeout(800);
  await shot(page, "03-post-one");
  await page.getByRole("button", { name: "Reply" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "04-reply");
  await openLink(page, "/users/zed");
  await page.waitForTimeout(800);
  await shot(page, "05-profile");
  await page.locator('button[data-action="mention"]').first().click().catch(()=>{});
  await page.waitForTimeout(300);
  await shot(page, "06-mention");
  await openAccounts(page);
  await shot(page, "07-accounts");
  await page.keyboard.press("Escape");
  await addAccount(page, "bob");
  await openLink(page, "/notes/1");
  await page.waitForTimeout(800);
  await shot(page, "08-post-two");
  await page.getByRole("tab", { name: "Post" }).click();
  await shot(page, "09-compose-two");
  await page.locator("#post-text").fill("Hello @dana@other.example and https://x.example");
  await shot(page, "10-compose-text");
});
