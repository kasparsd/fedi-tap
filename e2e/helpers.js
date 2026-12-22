import { expect } from "@playwright/test";

/** Clears the mock server's tokens, received activities and its "API off" switch. */
export async function resetMock(page) {
  await page.goto("/_dev/");
  await page.evaluate(() => fetch("/_dev/reset", { method: "POST" }));
}

/** The activities the mock server received, oldest first. */
export const received = (page) =>
  page.evaluate(() => fetch("/_dev/activities").then((response) => response.json()));

/** A mock user's profile link on the server under test. */
export const profileLink = (page, user) => `${new URL(page.url()).origin}/users/${user}`;

/** Any post or profile on the mock server, as a link. */
export const mockUrl = (page, path) => `${new URL(page.url()).origin}${path}`;

/** The link field once an account is connected: signed out, the page has one too. */
export const SIGNED_IN_LINK = 'main:not([data-view="signed-out"]) #post-url';

/**
 * Signs in as a mock user with a profile link, through the mock's authorize page, and waits for
 * the page to come back. `from` is the first address (a shared link, for example).
 */
export async function signIn(page, user, { from = "/", ready = SIGNED_IN_LINK } = {}) {
  await page.goto(from);
  const origin = new URL(page.url()).origin;
  await page.fill("#account-input", `${origin}/users/${user}`);
  await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#continue")]);
  await page.selectOption("select[name=user]", user);
  await Promise.all([
    page.waitForURL((url) => url.origin === origin && url.pathname === "/"),
    page.click("button[value=approve]"),
  ]);
  await page.waitForSelector(ready, { timeout: 30000 });
}

/** Opens a link through the form and waits for the post or profile card. */
export async function openLink(page, path) {
  await page.fill("#post-url", mockUrl(page, path));
  await page.click("#open-link");
  await expect(page.locator("#target-card")).toBeVisible();
}

/**
 * The screen the page is on, from `main[data-view]` (signed-out, ready, loaded or unsupported), so
 * tests do not depend on headings or other copy that is free to change.
 */
export const expectView = (page, view) =>
  expect(page.locator("main")).toHaveAttribute("data-view", view);

/** Signed in, with or without a post loaded. */
export const expectSignedIn = (page) => expectView(page, /^(ready|loaded)$/);

/** The width of an element in pixels. */
export async function widthOf(locator) {
  const box = await locator.boundingBox();
  return Math.round(box.width * 10) / 10;
}

/** The page's own vertical position of an element, which moves when content above it changes size. */
export function topOf(locator) {
  return locator.evaluate((element) => Math.round(element.getBoundingClientRect().top + scrollY));
}

/** One of the action buttons (Like, Repost, Reply, Follow), whatever it currently says. */
export const action = (page, name) => page.locator(`button[data-action="${name.toLowerCase()}"]`);

/** The problem card in a slot ("auth", "lookup", "compose" ...), whatever it says. */
export const problem = (page, slot) =>
  page.locator(`#${slot === "auth" ? "error" : `${slot}-error`} [role="alert"]`);

/** An account's row of actions under the loaded post, found by its user name (`alice` of alice@host). */
export const lane = (page, user) => page.locator(`[data-lane$="/users/${user}"]`);

/** One action of one account: `action(page, "Like")` is any account's; `laneAction` is that account's. */
export const laneAction = (page, user, name) =>
  lane(page, user).locator(`button[data-action="${name.toLowerCase()}"]`);

/** Opens the Settings dialog, where the accounts are listed, added and removed. */
export async function openAccounts(page) {
  await page.click("#account-settings");
  await expect(page.locator("#accounts-sheet")).toHaveJSProperty("open", true);
}

/** Adds another mock account from inside the Settings dialog. */
export async function addAccount(page, user) {
  await openAccounts(page);
  await page.fill("#account-input", profileLink(page, user));
  await Promise.all([page.waitForURL(/oauth\/authorize/), page.click("#accounts-sheet #continue")]);
  await page.selectOption("select[name=user]", user);
  const origin = new URL(page.url()).origin;
  await Promise.all([
    page.waitForURL((url) => url.origin === origin && url.pathname === "/"),
    page.click("button[value=approve]"),
  ]);
  await expectConnected(page, user);
  await expect(page.locator("#post-url")).toBeVisible();
}

/** The account (by user name) is saved in this browser: the page saves it as it returns from the server. */
export const expectConnected = (page, user) =>
  page.waitForFunction(
    (name) =>
      Object.keys(localStorage).some(
        (key) =>
          key.startsWith("feditap.accounts") &&
          Object.keys(JSON.parse(localStorage.getItem(key)).accounts).some((id) =>
            id.endsWith(`/users/${name}`),
          ),
      ),
    user,
  );
