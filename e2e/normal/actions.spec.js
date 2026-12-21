import { expect, test } from "@playwright/test";
import {
  action,
  addAccount,
  expectConnected,
  expectSignedIn,
  expectView,
  lane,
  laneAction,
  mockUrl,
  openLink,
  problem,
  received,
  resetMock,
  signIn,
} from "../helpers.js";

test.beforeEach(async ({ page }) => {
  await resetMock(page);
  await signIn(page, "alice");
});

test("opens a post and shows its author, text and source", async ({ page }) => {
  await openLink(page, "/notes/1");
  await expectView(page, "loaded");
  await expect(page.locator("#target-name")).toHaveText("Dana Writer");
  await expect(page.locator("#target-excerpt")).toContainText("share sheet shortcut");
  await expect(page.locator("#target-link")).toHaveAttribute("href", mockUrl(page, "/notes/1"));
});

test("a profile offers Follow and Mention, not post reactions", async ({ page }) => {
  await openLink(page, "/users/zed");
  await expect(action(page, "Follow")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mention @zed@localhost", exact: true }),
  ).toBeVisible();
  for (const name of ["Like", "Repost", "Reply"]) {
    await expect(action(page, name)).toHaveCount(0);
  }
});

// Like, Repost and Follow are toggles: pressing one that is on undoes it.
test("like and undo", async ({ page }) => {
  await openLink(page, "/notes/1");
  const like = action(page, "Like");
  await expect(like).toHaveAttribute("aria-pressed", "false");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "false");
  const types = (await received(page)).map((activity) => activity.type);
  expect(types).toEqual(["Like", "Undo"]);
});

test("repost and follow the author", async ({ page }) => {
  await openLink(page, "/notes/1");
  await action(page, "Repost").click();
  await expect(action(page, "Repost")).toHaveAttribute("aria-pressed", "true");
  await action(page, "Follow").click();
  await expect(action(page, "Follow")).toHaveAttribute("aria-pressed", "true");
  const types = (await received(page)).map((activity) => activity.type);
  expect(types).toEqual(["Announce", "Follow"]);
});

test("a reply tags the author separately and escapes what was typed", async ({ page }) => {
  await openLink(page, "/notes/1");
  await action(page, "Reply").click();
  await expect(page.locator("#reply-form")).toBeVisible();
  await expect(page.locator("#reply-text")).toBeFocused();
  await expect(page.getByRole("heading", { name: "Your reply" })).toBeVisible();
  await expect(page.locator("#reply-send")).toBeDisabled();
  await page.fill("#reply-text", "Nice <post> & more");
  await page.click("#reply-send");
  await expect(page.locator("#reply-form")).toHaveCount(0);
  const [reply] = await received(page);
  expect(reply.type).toBe("Create");
  expect(reply.object.content).toBe("<p>Nice &lt;post&gt; &amp; more</p>");
  expect(reply.object.tag).toMatchObject([{ type: "Mention", name: "@dana@localhost" }]);
});

test("a reply sent from the keyboard leaves focus on Reply, not on Like", async ({ page }) => {
  await openLink(page, "/notes/1");
  await action(page, "Reply").click();
  await page.fill("#reply-text", "By keyboard");
  await page.focus("#reply-send");
  await page.keyboard.press("Enter");
  await expect(page.locator("#reply-form")).toHaveCount(0);
  await expect(action(page, "Reply")).toBeFocused();
  // Enter again opens a new reply; nothing is liked.
  await page.keyboard.press("Enter");
  await expect(page.locator("#reply-form")).toBeVisible();
  expect((await received(page)).map((activity) => activity.type)).toEqual(["Create"]);
});

test("a reply to a followers-only post stays followers-only", async ({ page }) => {
  await openLink(page, "/notes/4");
  await action(page, "Reply").click();
  await expect(page.locator("#reply-visibility")).toHaveValue("private");
  await page.fill("#reply-text", "Hi");
  await page.click("#reply-send");
  await expect(page.locator("#reply-form")).toHaveCount(0);
  const [reply] = await received(page);
  expect(reply.to.join()).not.toContain("#Public");
  expect(reply.cc.join()).not.toContain("#Public");
  expect(reply.object.to).toEqual(reply.to);
});

test("a followers-only post can't be reposted, and a tap says why", async ({ page }) => {
  await openLink(page, "/notes/4");
  const repost = action(page, "Repost");
  await expect(repost).toHaveAttribute("aria-disabled", "true");
  await expect(page.locator("[data-server-links] [data-intent=repost]")).toHaveCount(0);
  // Playwright won't click an aria-disabled button; a person can, and that's the tap being tested.
  await repost.click({ force: true });
  await expect(page.locator("#action-status")).not.toBeEmpty();
  await expect(page.locator(".pill")).toBeVisible();
  await expect(repost).toHaveAttribute("aria-pressed", "false");
  expect(await received(page)).toEqual([]);
});

test("editing the link locks the post that was opened for the old one", async ({ page }) => {
  await openLink(page, "/notes/1");
  await expect(page.locator("#post")).toHaveJSProperty("inert", false);
  await page.fill("#post-url", mockUrl(page, "/notes/2"));
  await expect(page.locator("#post")).toHaveJSProperty("inert", true);
  await page.fill("#post-url", mockUrl(page, "/notes/1"));
  await expect(page.locator("#post")).toHaveJSProperty("inert", false);
});

test("Escape and Cancel close the reply form and keep the draft", async ({ page }) => {
  await openLink(page, "/notes/1");
  await action(page, "Reply").click();
  await expect(action(page, "Reply")).toHaveAttribute("aria-expanded", "true");
  await expect(action(page, "Reply")).not.toHaveAttribute("aria-haspopup", /./);
  await page.fill("#reply-text", "Draft");
  await page.keyboard.press("Escape");
  await expect(page.locator("#reply-form")).toHaveCount(0);
  await expect(action(page, "Reply")).toHaveAttribute("aria-expanded", "false");
  await expect(action(page, "Reply")).toBeFocused();
  await action(page, "Reply").click();
  await expect(page.locator("#reply-text")).toHaveValue("Draft");
  await page.click("#reply-cancel");
  await expect(page.locator("#reply-form")).toHaveCount(0);
  await expect(action(page, "Reply")).toBeFocused();
});

test("a reply form is part of the page: the post and the link field stay usable", async ({
  page,
}) => {
  await openLink(page, "/notes/1");
  await action(page, "Reply").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator("#target-card")).toBeVisible();
  await expect(page.locator("#post-url")).toBeEditable();
});

test("a missing post shows the problem and leaves nothing behind", async ({ page }) => {
  await openLink(page, "/notes/1");
  await page.fill("#post-url", mockUrl(page, "/notes/404"));
  await page.click("#open-link");
  await expect(problem(page, "lookup")).toBeVisible();
  await expect(page.locator("#post-url")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#post-url")).toHaveAttribute(
    "aria-describedby",
    "lookup-hint lookup-error-text",
  );
  await expect(page.locator("#lookup-error details summary")).toBeVisible();
  await expect(page.locator("#target-card")).toHaveCount(0);
  await expect(page.locator("#post")).toHaveCount(0);
  await expect(page.locator("#post-url")).toBeEditable();
});

test("a link that isn't a post or profile says what it is and offers it in the browser", async ({
  page,
}) => {
  for (const path of ["/web/page", "/web/collection"]) {
    await page.fill("#post-url", mockUrl(page, path));
    await page.click("#open-link");
    await expect(problem(page, "lookup")).toBeVisible();
    // The link comes back to the person, so they can see what it is.
    await expect(page.locator("#lookup-error details a")).toHaveAttribute(
      "href",
      mockUrl(page, path),
    );
    await expect(page.locator("#target-card")).toHaveCount(0);
  }
});

test("something that isn't a link gets the app's own message", async ({ page }) => {
  await page.fill("#post-url", "http://localhost/insecure");
  await page.click("#open-link");
  await expect(problem(page, "lookup")).toBeVisible();
  await expect(page.locator("#post-url")).toHaveAttribute("aria-invalid", "true");
});

test("a reload reopens the link for the same account", async ({ page }) => {
  await openLink(page, "/notes/1");
  await page.reload();
  await expect(page.locator("#target-card")).toBeVisible();
  await expectSignedIn(page);
  await expectConnected(page, "alice");
  await expect(lane(page, "alice")).toBeVisible();
});

test("a post groups the in-app actions and the server's own actions", async ({ page }) => {
  await openLink(page, "/notes/1");
  const origin = new URL(page.url()).origin;
  await expect(page.locator("[data-lane] .group-label", { hasText: "Using API" })).toBeVisible();
  await expect(page.locator("[data-lane] .group-label", { hasText: "links" })).toBeVisible();
  const expected = {
    like: ["like", "/notes/1"],
    repost: ["announce", "/notes/1"],
    reply: ["create", "/notes/1"],
    follow: ["follow", "/users/dana"],
    open: [null, "/notes/1"],
  };
  const ids = await page
    .locator("[data-server-links] a")
    .evaluateAll((links) => links.map((a) => a.dataset.intent));
  expect(ids).toEqual(Object.keys(expected));
  for (const [name, [intent, path]] of Object.entries(expected)) {
    const link = page.locator(`[data-server-links] [data-intent=${name}]`);
    const href = new URL(await link.getAttribute("href"));
    expect(href.pathname).toBe("/interactions");
    expect(href.searchParams.get("uri")).toBe(`${origin}${path}`);
    expect(href.searchParams.get("intent")).toBe(intent);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
});

test("the reply form has only the in-app reply", async ({ page }) => {
  await openLink(page, "/notes/1");
  await action(page, "Reply").click();
  await expect(page.locator("#reply-text")).toBeVisible();
  await expect(page.locator("#reply-form a")).toHaveCount(0);
});

test("a profile offers the server's own Follow and Open only", async ({ page }) => {
  await openLink(page, "/users/zed");
  const ids = await page
    .locator("[data-server-links] a")
    .evaluateAll((links) => links.map((a) => a.dataset.intent));
  expect(ids).toEqual(["follow", "open"]);
});

test("hostile markup in a post reaches the page only as plain text", async ({ page }) => {
  await openLink(page, "/notes/5");
  const excerpt = page.locator("#target-excerpt");
  await expect(excerpt).toContainText("Safe words.");
  const text = await excerpt.textContent();
  expect(text).toContain("click");
  // Escaped markup stays visible as characters; code from script and style never shows as text.
  expect(text).toContain("<b>not bold</b>");
  expect(text).not.toMatch(/__pwned|display:none|vector|\u202E|\u200B/);
  // The excerpt is one text node: no element was inserted, and nothing ran.
  await expect(excerpt.locator("*")).toHaveCount(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
});

test("a long post is cut to a known length with an ellipsis", async ({ page }) => {
  await openLink(page, "/notes/2");
  const text = await page.locator("#target-excerpt").textContent();
  expect(Array.from(text).length).toBeLessThanOrEqual(600);
});

test("pasting a whole link into the field opens it, replacing what was there", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openLink(page, "/notes/1");
  const next = mockUrl(page, "/users/zed");
  await page.evaluate((text) => navigator.clipboard.writeText(`  ${text}\n`), next);
  // The caret is wherever the click put it: the old link is replaced all the same.
  await page.click("#post-url");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.locator("#post-url")).toHaveValue(next);
  await expect(action(page, "Like")).toHaveCount(0);
  await expect(action(page, "Follow")).toBeVisible();
});

test("pasting part of a link only edits the field", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const start = mockUrl(page, "/notes/");
  await page.evaluate(() => navigator.clipboard.writeText("1"));
  await page.fill("#post-url", start);
  await page.press("#post-url", "End");
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.locator("#post-url")).toHaveValue(`${start}1`);
  await expectView(page, "ready");
});

// The browser hands a registered link over as `?url=web+reply:host/path`.
test("a web+reply: link opens the post with the reply composer", async ({ page }) => {
  const link = `web+reply:${mockUrl(page, "/notes/1").replace("https://", "")}`;
  await page.goto(`/?url=${encodeURIComponent(link)}`);
  await expectView(page, "loaded");
  await expect(page.locator("#reply-text")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("url")).toBe(mockUrl(page, "/notes/1"));
});

test("each account has its own actions under the post, and acts alone", async ({ page }) => {
  await addAccount(page, "mario");
  await openLink(page, "/notes/1");
  await expect(lane(page, "alice")).toBeVisible();
  await expect(lane(page, "mario")).toBeVisible();
  // Bookmark is Mastodon-API only: mario's row has it, alice's doesn't.
  await expect(laneAction(page, "mario", "Bookmark")).toBeVisible();
  await expect(laneAction(page, "alice", "Bookmark")).toBeHidden();

  await laneAction(page, "alice", "Like").click();
  await expect(laneAction(page, "alice", "Like")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#action-status")).toContainText("Liked as @alice");
  // The other account has not liked it.
  await expect(laneAction(page, "mario", "Like")).toHaveAttribute("aria-pressed", "false");

  await laneAction(page, "mario", "Like").click();
  await expect(laneAction(page, "mario", "Like")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#action-status")).toContainText("Liked as @mario");
  await expect(laneAction(page, "alice", "Like")).toHaveAttribute("aria-pressed", "true");
});

test("a reply opens in the row of the account whose Reply was pressed, with its own draft", async ({
  page,
}) => {
  await addAccount(page, "mario");
  await openLink(page, "/notes/1");
  await laneAction(page, "alice", "Reply").click();
  await expect(lane(page, "alice").locator("#reply-form")).toBeVisible();
  await page.fill("#reply-text", "From alice");
  await laneAction(page, "mario", "Reply").click();
  await expect(lane(page, "mario").locator("#reply-form")).toBeVisible();
  await expect(page.locator("#reply-text")).toHaveValue("");
  await page.fill("#reply-text", "From mario");
  await laneAction(page, "alice", "Reply").click();
  await expect(lane(page, "alice").locator("#reply-form")).toBeVisible();
  await expect(page.locator("#reply-text")).toHaveValue("From alice");
});
