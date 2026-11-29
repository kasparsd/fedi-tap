import { expect, test } from "@playwright/test";
import { action, mockUrl, openLink, received, resetMock, signIn } from "../helpers.js";

// "mario" is a Mastodon-API account on the mock (bookmarks, images); "alice" uses the ActivityPub API.
test.beforeEach(({ page }) => resetMock(page));

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const image = (name) => ({ name, mimeType: "image/png", buffer: PNG });
const sheet = (page) => page.locator("#compose-sheet");
const types = async (page) => (await received(page)).map((activity) => activity.type);

async function openPost(page) {
  await page.click("#compose-open");
  await expect(sheet(page)).toHaveJSProperty("open", true);
  await expect(page.locator("#compose-text")).toBeFocused();
}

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

test.describe("new post", () => {
  test("starts empty without a link, and posts publicly in the chosen language", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await openPost(page);
    await expect(page.locator("#compose-text")).toHaveValue("");
    await expect(page.locator("#compose-send")).toBeDisabled();
    await expect(page.locator("#compose-note")).toHaveText("Posts are public.");
    await page.fill("#compose-text", "Hello fediverse");
    await page.selectOption("#compose-language", "lv");
    await page.click("#compose-send");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    const [status] = await received(page);
    expect(status).toMatchObject({
      type: "Status",
      content: "Hello fediverse",
      visibility: "public",
      language: "lv",
      in_reply_to_id: null,
      media_ids: [],
    });
    await expect(page.locator("#action-status")).toContainText("Posted as @mario");
  });

  test("remembers the language between posts", async ({ page }) => {
    await signIn(page, "mario");
    await openPost(page);
    await page.selectOption("#compose-language", "de");
    await page.click("#compose-cancel");
    await page.reload();
    await openPost(page);
    await expect(page.locator("#compose-language")).toHaveValue("de");
  });

  test("includes the opened post's link and mentions its author", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await openPost(page);
    await expect(page.locator("#compose-text")).toHaveValue(
      `@dana@social.example ${mockUrl(page, "/notes/1")}\n\n`,
    );
    await page.keyboard.type("Worth a read");
    await page.click("#compose-send");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    const [status] = await received(page);
    expect(status.content).toBe(
      `@dana@social.example ${mockUrl(page, "/notes/1")}\n\nWorth a read`,
    );
  });

  test("a profile starts with its mention only", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/users/zed");
    await openPost(page);
    await expect(page.locator("#compose-text")).toHaveValue("@zed@social.example\n\n");
  });

  test("any other link in the field is included as it is", async ({ page }) => {
    await signIn(page, "mario");
    await page.fill("#post-url", "https://blog.example/an-article");
    await openPost(page);
    await expect(page.locator("#compose-text")).toHaveValue("https://blog.example/an-article\n\n");
  });

  test("keeps its draft when closed, and a reply keeps its own", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await page.click("#compose-open");
    await page.fill("#compose-text", "A post draft");
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    await action(page, "Reply").click();
    await expect(page.locator("#compose-title")).toHaveText("Reply");
    await expect(page.locator("#compose-text")).toHaveValue("");
    await page.fill("#compose-text", "A reply draft");
    await page.keyboard.press("Escape");
    await page.click("#compose-open");
    await expect(page.locator("#compose-title")).toHaveText("New post");
    await expect(page.locator("#compose-text")).toHaveValue("A post draft");
  });

  test("an ActivityPub account posts with a language and no image control", async ({ page }) => {
    await signIn(page, "alice");
    await openLink(page, "/notes/1");
    await openPost(page);
    await expect(page.locator("#compose-add-image")).toHaveCount(0);
    await page.keyboard.type("Look");
    await page.selectOption("#compose-language", "fr");
    await page.click("#compose-send");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    const [create] = await received(page);
    expect(create.type).toBe("Create");
    expect(create.to).toEqual(["https://www.w3.org/ns/activitystreams#Public"]);
    expect(create.object.inReplyTo).toBeUndefined();
    expect(create.object.contentMap.fr).toBe(create.object.content);
    expect(create.object.content).toContain("@dana@localhost");
    expect(create.object.tag).toMatchObject([{ type: "Mention", name: "@dana@localhost" }]);
  });
});

test.describe("images", () => {
  test("uploads each image with its description and attaches them", async ({ page }) => {
    await signIn(page, "mario");
    await openPost(page);
    await page.fill("#compose-text", "Look at this");
    await page.setInputFiles("#compose-file", [image("cat.png"), image("dog.png")]);
    await expect(page.locator("#compose-images li")).toHaveCount(2);
    await expect(page.locator("#compose-images canvas")).toHaveCount(2);
    await page.getByLabel("Description of image 1").fill("A cat on a sofa");
    await page.click("#compose-send");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    const log = await received(page);
    expect(log.map((entry) => entry.type)).toEqual(["Media", "Media", "Status"]);
    expect(log[0]).toMatchObject({ file: "cat.png", description: "A cat on a sofa" });
    expect(log[1]).toMatchObject({ file: "dog.png", description: "" });
    expect(log[2].media_ids).toEqual(["m1", "m2"]);
  });

  test("an image alone is enough, and Remove drops it", async ({ page }) => {
    await signIn(page, "mario");
    await openPost(page);
    await page.setInputFiles("#compose-file", image("cat.png"));
    await expect(page.locator("#compose-send")).toBeEnabled();
    await page.getByRole("button", { name: "Remove image 1" }).click();
    await expect(page.locator("#compose-images")).toHaveCount(0);
    await expect(page.locator("#compose-send")).toBeDisabled();
    await expect(page.locator("#compose-add-image")).toBeFocused();
  });

  test("four images at most, and only images", async ({ page }) => {
    await signIn(page, "mario");
    await openPost(page);
    await page.setInputFiles("#compose-file", [
      ...["a", "b", "c", "d", "e"].map((name) => image(`${name}.png`)),
    ]);
    await expect(page.locator("#compose-images li")).toHaveCount(4);
    await expect(page.locator("#compose-status")).toHaveText("A post holds 4 images at most.");
    await expect(page.locator("#compose-add-image")).toHaveAttribute("aria-disabled", "true");
  });

  test("a reply can carry an image too", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#compose-text", "Same here");
    await page.setInputFiles("#compose-file", image("me.png"));
    await page.click("#compose-send");
    await expect(sheet(page)).toHaveJSProperty("open", false);
    const log = await received(page);
    expect(log.map((entry) => entry.type)).toEqual(["Media", "Status"]);
    expect(log[1]).toMatchObject({
      content: "@dana@social.example Same here",
      in_reply_to_id: "1001",
      media_ids: ["m1"],
    });
  });
});
