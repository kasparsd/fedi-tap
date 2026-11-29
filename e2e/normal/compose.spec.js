import { expect, test } from "@playwright/test";
import { action, mockUrl, openLink, received, resetMock, signIn } from "../helpers.js";

// "mario" is a Mastodon-API account on the mock (bookmarks, images); "alice" uses the ActivityPub API.
test.beforeEach(({ page }) => resetMock(page));

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const image = (name) => ({ name, mimeType: "image/png", buffer: PNG });
const types = async (page) => (await received(page)).map((activity) => activity.type);
const tab = (page, name) => page.getByRole("tab", { name });
const selected = (page, name) => expect(tab(page, name)).toHaveAttribute("aria-selected", "true");

test.describe("bookmarks", () => {
  test("a Mastodon-API account bookmarks a post and undoes it", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    const bookmark = action(page, "Bookmark");
    await expect(bookmark).toHaveAttribute("aria-pressed", "false");
    await bookmark.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
    await expect(bookmark).toContainText("Bookmarked");
    await bookmark.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "false");
    expect(await types(page)).toEqual(["Bookmark", "Undo Bookmark"]);
  });

  test("a profile has no Bookmark", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/users/zed");
    await expect(action(page, "Bookmark")).toHaveCount(0);
  });

  test("an ActivityPub account has none, as bookmarks are not part of that API", async ({
    page,
  }) => {
    await signIn(page, "alice");
    await openLink(page, "/notes/1");
    await expect(action(page, "Like")).toBeVisible();
    await expect(action(page, "Bookmark")).toHaveCount(0);
  });
});

test.describe("tabs", () => {
  test("React and Post are real tabs, with React first", async ({ page }) => {
    await signIn(page, "mario");
    await expect(page.getByRole("tablist", { name: "What to do" })).toBeVisible();
    await expect(page.getByRole("tab")).toHaveText(["React", "Post"]);
    await selected(page, "React");
    await expect(tab(page, "React")).toHaveAttribute("aria-controls", "panel-react");
    await expect(page.locator("#panel-react")).toBeVisible();
    await expect(page.locator("#panel-post")).toBeHidden();
    await expect(tab(page, "Post")).toHaveAttribute("tabindex", "-1");
    // The link field belongs to React; Post has no reference.
    await expect(page.locator("#post-url")).toBeVisible();
    await tab(page, "Post").click();
    await selected(page, "Post");
    await expect(page.locator("#panel-post")).toBeVisible();
    await expect(page.locator("#panel-react")).toBeHidden();
    await expect(page.locator("#post-url")).toBeHidden();
    await expect(page.locator("#post-text")).toBeVisible();
  });

  test("the selected tab stands out from the other", async ({ page }) => {
    await signIn(page, "mario");
    const style = (name) =>
      tab(page, name).evaluate((element) => {
        const css = getComputedStyle(element);
        return { weight: css.fontWeight, border: css.borderTopColor, fill: css.backgroundColor };
      });
    const on = await style("React");
    const off = await style("Post");
    expect(Number(on.weight)).toBeGreaterThan(Number(off.weight));
    expect(on.border).not.toBe(off.border);
    expect(on.fill).not.toBe(off.fill);
  });

  test("arrows, Home and End move between the tabs", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "React").focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Post")).toBeFocused();
    await selected(page, "Post");
    await expect(tab(page, "Post")).toHaveAttribute("tabindex", "0");
    await expect(tab(page, "React")).toHaveAttribute("tabindex", "-1");
    await page.keyboard.press("ArrowRight");
    await selected(page, "React");
    await page.keyboard.press("End");
    await selected(page, "Post");
    await page.keyboard.press("Home");
    await selected(page, "React");
    await page.keyboard.press("ArrowLeft");
    await selected(page, "Post");
  });

  test("the last tab is remembered, a shared link opens React, and ?tab=post opens Post", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.reload();
    await selected(page, "Post");
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/1"))}`);
    await selected(page, "React");
    await expect(page.locator("#target-card")).toBeVisible();
    await page.goto("/?tab=post");
    await selected(page, "Post");
    expect(new URL(page.url()).search).toBe("");
    await page.click("#tab-react");
    await page.goto("/?tab=post");
    await selected(page, "Post");
  });

  test("drafts and the loaded post survive switching tabs", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "A reply draft");
    await tab(page, "Post").click();
    await page.fill("#post-text", "A post draft");
    await tab(page, "React").click();
    await expect(page.locator("#target-card")).toBeVisible();
    await expect(page.locator("#reply-text")).toHaveValue("A reply draft");
    await tab(page, "Post").click();
    await expect(page.locator("#post-text")).toHaveValue("A post draft");
  });

  test("the page title names the tab", async ({ page }) => {
    await signIn(page, "mario");
    await expect(page).toHaveTitle(/^Open a post or profile/);
    await tab(page, "Post").click();
    await expect(page).toHaveTitle(/^New post/);
  });
});

test.describe("post", () => {
  test("starts empty and posts publicly in the chosen language", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-send")).toBeDisabled();
    await expect(page.locator("#post-note")).toHaveText("Posts are public.");
    await page.fill("#post-text", "Hello fediverse");
    await page.selectOption("#post-language", "lv");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    const [status] = await received(page);
    expect(status).toMatchObject({
      type: "Status",
      content: "Hello fediverse",
      visibility: "public",
      language: "lv",
      in_reply_to_id: null,
      media_ids: [],
    });
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-text")).toBeFocused();
  });

  test("remembers the language between visits", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.selectOption("#post-language", "de");
    await page.reload();
    await expect(page.locator("#post-language")).toHaveValue("de");
  });

  test("an ActivityPub account posts with a language and no image control", async ({ page }) => {
    await signIn(page, "alice");
    await tab(page, "Post").click();
    await expect(page.locator("#post-add-image")).toHaveCount(0);
    await expect(page.locator("#panel-post")).toContainText("no image upload");
    await page.fill("#post-text", "Look");
    await page.selectOption("#post-language", "fr");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @alice");
    const [create] = await received(page);
    expect(create.type).toBe("Create");
    expect(create.to).toEqual(["https://www.w3.org/ns/activitystreams#Public"]);
    expect(create.object.inReplyTo).toBeUndefined();
    expect(create.object.tag).toBeUndefined();
    expect(create.object.content).toBe("<p>Look</p>");
    expect(create.object.contentMap.fr).toBe(create.object.content);
  });

  test("a link that isn't a Fediverse post can be written into a post", async ({ page }) => {
    await signIn(page, "alice");
    await page.fill("#post-url", mockUrl(page, "/web/page"));
    await page.click("#open-link");
    const bridge = page.getByRole("button", { name: "Write a post with this link" });
    await expect(bridge).toBeVisible();
    await bridge.click();
    await selected(page, "Post");
    await expect(page.locator("#post-text")).toHaveValue(`${mockUrl(page, "/web/page")}\n\n`);
    await expect(page.locator("#post-text")).toBeFocused();
    // What was written stays above the link when it is added again.
    await tab(page, "React").click();
    await page.getByRole("button", { name: "Write a post with this link" }).click();
    await expect(page.locator("#post-text")).toHaveValue(
      `${mockUrl(page, "/web/page")}\n\n${mockUrl(page, "/web/page")}\n\n`,
    );
  });

  test("a Mastodon-API server's not-found answer offers the same", async ({ page }) => {
    await signIn(page, "mario");
    await page.fill("#post-url", "https://blog.example/bike-chains");
    await page.click("#open-link");
    await page.getByRole("button", { name: "Write a post with this link" }).click();
    await expect(page.locator("#post-text")).toHaveValue("https://blog.example/bike-chains\n\n");
  });
});

test.describe("images", () => {
  test("uploads each image with its description and attaches them", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Look at this");
    await page.setInputFiles("#post-file", [image("cat.png"), image("dog.png")]);
    await expect(page.locator("#post-images li")).toHaveCount(2);
    await expect(page.locator("#post-images canvas")).toHaveCount(2);
    await expect(page.locator("#post-add-image")).toContainText("Add more images");
    await page.getByLabel("Description of image 1").fill("A cat on a sofa");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    const log = await received(page);
    expect(log.map((entry) => entry.type)).toEqual(["Media", "Media", "Status"]);
    expect(log[0]).toMatchObject({ file: "cat.png", description: "A cat on a sofa" });
    expect(log[1]).toMatchObject({ file: "dog.png", description: "" });
    expect(log[2].media_ids).toEqual(["m1", "m2"]);
  });

  test("an image alone is enough, and Remove drops it", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles("#post-file", image("cat.png"));
    await expect(page.locator("#post-send")).toBeEnabled();
    await page.getByRole("button", { name: "Remove image 1" }).click();
    await expect(page.locator("#post-images")).toHaveCount(0);
    await expect(page.locator("#post-send")).toBeDisabled();
    await expect(page.locator("#post-add-image")).toBeFocused();
  });

  test("four images at most", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles(
      "#post-file",
      ["a", "b", "c", "d", "e"].map((name) => image(`${name}.png`)),
    );
    await expect(page.locator("#post-images li")).toHaveCount(4);
    await expect(page.locator("#post-status")).toHaveText("A post holds 4 images at most.");
    await expect(page.locator("#post-add-image")).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("#post-add-image")).toContainText("4 images added");
  });

  test("a reply can carry an image too", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "Same here");
    await page.setInputFiles("#reply-file", image("me.png"));
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    const log = await received(page);
    expect(log.map((entry) => entry.type)).toEqual(["Media", "Status"]);
    expect(log[1]).toMatchObject({
      content: "@dana@social.example Same here",
      in_reply_to_id: "1001",
      media_ids: ["m1"],
    });
  });
});
