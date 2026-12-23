import { expect, test } from "@playwright/test";
import { NOSTR_SAMPLES } from "../../tools/mock-nostr.js";
import { expectView, problem, resetMock, signIn } from "../helpers.js";

// Nostr links are only previewed, read from the mock server's relay (tools/mock-nostr.js).

const share = (code) => `/?url=${encodeURIComponent(`nostr:${code}`)}`;
const card = (page) => page.locator("#target-card");

test.beforeEach(({ page }) => resetMock(page));

test("a shared nostr: link is previewed before sign-in, with no buttons", async ({ page }) => {
  await page.goto(share(NOSTR_SAMPLES.note));
  await expect(card(page)).toContainText("Hello from the mock Nostr relay.");
  await expect(page.locator("#target-name")).toHaveText("Alice Nostr");
  await expect(page.locator("#target-link")).toHaveAttribute(
    "href",
    `https://njump.me/${NOSTR_SAMPLES.note}`,
  );
  await expect(page.locator("#preview button")).toHaveCount(0);
  await expectView(page, "signed-out");
});

test("long-form posts, profiles and accounts with no profile are shown", async ({ page }) => {
  await page.goto(share(NOSTR_SAMPLES.article));
  await expect(card(page)).toContainText("A long-form post");
  await page.goto(share(NOSTR_SAMPLES.profile));
  await expect(card(page)).toContainText("A mock Nostr account.");
  await page.goto(share(NOSTR_SAMPLES.unnamed));
  await expect(page.locator("#target-name")).toHaveText(/^npub1/);
});

test("with an account connected it is shown without actions, and the next link replaces it", async ({
  page,
}) => {
  await signIn(page, "alice");
  await page.fill("#post-url", NOSTR_SAMPLES.note);
  await page.click("#open-link");
  await expect(card(page)).toContainText("Hello from the mock Nostr relay.");
  await expect(page.locator("#panel-react [data-action]")).toHaveCount(0);
  await page.fill("#post-url", `${new URL(page.url()).origin}/notes/1`);
  await page.click("#open-link");
  await expectView(page, "loaded");
  await expect(page.locator("#preview")).toHaveCount(0);
  await expect(card(page)).not.toContainText("Hello from the mock Nostr relay.");

  await page.fill("#post-url", NOSTR_SAMPLES.missing);
  await page.click("#open-link");
  await expect(problem(page, "lookup")).toContainText("Couldn’t find this post");
  await expectView(page, "ready");
});
