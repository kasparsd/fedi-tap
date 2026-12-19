import { expect, test } from "@playwright/test";
import {
  action,
  addAccount,
  circle,
  mockUrl,
  openLink,
  profileLink,
  received,
  resetMock,
  signIn,
} from "../helpers.js";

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

test.describe("contextual mentions", () => {
  const mention = (page) => page.getByRole("button", { name: "Mention", exact: true });

  test("a reply toggles an editable author prefix next to Add images", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    const field = page.getByRole("textbox", { name: "Your reply", exact: true });
    await field.fill("Hello\n\n there");
    await expect(
      page.locator("#reply-form").getByRole("button", { name: "Add images" }),
    ).toBeEnabled();
    await expect(mention(page)).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("#reply-mention-note")).toContainText("without notifying");
    await mention(page).click();
    await expect(field).toHaveValue("@dana@social.example Hello\n\n there");
    await expect(mention(page)).toHaveAttribute("aria-pressed", "true");
    await mention(page).click();
    await expect(field).toHaveValue("Hello\n\n there");
    await page.selectOption("#reply-visibility", "direct");
    await expect(page.locator("#reply-mention-note")).toContainText("added on send");
    await mention(page).click();
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    const [status] = await received(page);
    expect(status).toMatchObject({
      content: "@dana@social.example Hello\n\n there",
      in_reply_to_id: "1001",
    });
  });

  test("a profile mention goes to the actor as a new post, and stays out of the Post tab", async ({
    page,
  }) => {
    await signIn(page, "alice");
    await openLink(page, "/users/zed");
    const opener = page.getByRole("button", { name: "Mention @zed@localhost", exact: true });
    await opener.click();
    const field = page.locator("#reply-text");
    await expect(field).toHaveAccessibleName("Your post");
    await field.fill("Nice to meet you.");
    await mention(page).click();
    await expect(field).toHaveValue("@zed@localhost Nice to meet you.");
    await tab(page, "Post").click();
    await expect(mention(page)).toHaveCount(0);
    await expect(page.locator("#post-text")).toHaveValue("");
    await tab(page, "React").click();
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    await expect(opener).toBeFocused();
    const [create] = await received(page);
    expect(create.cc).toContain(mockUrl(page, "/users/zed"));
    expect(create.object.tag).toEqual([
      { type: "Mention", href: mockUrl(page, "/users/zed"), name: "@zed@localhost" },
    ]);
    expect(create.object.inReplyTo).toBeUndefined();
  });
});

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
    await expect(page.locator("#post-visibility")).toHaveValue("public");
    // No language is picked for the person.
    await expect(page.locator("#post-language")).toHaveValue("");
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
    await expect(page.locator("#post-status")).toContainText("(public)");
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-text")).toBeFocused();
  });

  test("a language is picked for one post, not carried to the next", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Auf Deutsch");
    await page.selectOption("#post-language", "de");
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.locator("#post-language")).toHaveValue("de");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    await expect(page.locator("#post-language")).toHaveValue("");
  });

  test("an ActivityPub account posts with a language; Add images is off, with a notice why", async ({
    page,
  }) => {
    await signIn(page, "alice");
    await tab(page, "Post").click();
    const add = page.locator("#post-add-image");
    await expect(add).toBeDisabled();
    await expect(add).toHaveAccessibleDescription("This server has no image upload.");
    await expect(page.locator("#post-image-note")).toBeVisible();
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

// A paste as the browser would deliver it: a real 1×1 PNG per name, with text beside it if given.
const paste = (page, selector, { files, text }) =>
  page.evaluate(
    (clip) => {
      const data = new DataTransfer();
      const bytes = Uint8Array.from(atob(clip.png), (char) => char.charCodeAt(0));
      for (const name of clip.files) data.items.add(new File([bytes], name, { type: "image/png" }));
      if (clip.text) data.items.add(clip.text, "text/plain");
      const event = new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      });
      return !document.querySelector(clip.into).dispatchEvent(event);
    },
    { into: selector, files, text, png: image("pasted.png").buffer.toString("base64") },
  );

// A real picture over the mock's 2 MB limit: noise doesn't compress.
async function noisyImage(page, name) {
  const png = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 1000, height: 1000 });
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(1000, 1000);
    for (let i = 0; i < pixels.data.length; i += 1)
      pixels.data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return { name, mimeType: "image/png", buffer: Buffer.from(png, "base64") };
}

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
    await expect(page.locator("#post-image-note")).toHaveText("A post holds 4 images at most.");
    await expect(page.locator("#post-add-image")).toHaveAttribute("aria-disabled", "true");
    await expect(page.locator("#post-add-image")).toContainText("4 images added");
  });

  test("a pasted image is attached; pasted words stay words", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    // Whether the form took the paste over; what the browser would then type is its own business.
    expect(await paste(page, "#post-text", { files: ["shot.png"] })).toBe(true);
    await expect(page.locator("#post-images li")).toHaveCount(1);
    await expect(page.locator("#post-images .file-name")).toHaveText("shot.png");
    await expect(page.locator("#post-image-note")).toHaveText("1 image added.");
    expect(await paste(page, "#post-text", { files: ["words.png"], text: "Hello" })).toBe(false);
    await expect(page.locator("#post-images li")).toHaveCount(1);
    // Into an image's description works the same.
    await paste(page, "#post-images textarea", { files: ["two.png"] });
    await expect(page.locator("#post-images li")).toHaveCount(2);
  });

  test("a pasted image goes to the reply it is pasted into", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await paste(page, "#reply-text", { files: ["me.png"] });
    await expect(page.locator("#reply-images li")).toHaveCount(1);
  });

  test("a pasted image is not attached where the server has no image upload", async ({ page }) => {
    await signIn(page, "alice");
    await tab(page, "Post").click();
    await paste(page, "#post-text", { files: ["shot.png"] });
    await expect(page.locator("#post-image-note")).toHaveText("This server has no image upload.");
    await expect(page.locator("#post-images")).toHaveCount(0);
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
      content: "Same here",
      in_reply_to_id: "1001",
      media_ids: ["m1"],
    });
  });
});

test.describe("who can see a new post", () => {
  test("starts as Public, whatever the account's setting, then as the last post sent", async ({
    page,
  }) => {
    await signIn(page, "quiet");
    await page.click("#tab-post");
    const visibility = page.locator("#post-visibility");
    await expect(visibility).toHaveValue("public");
    // A choice that isn't sent stays with the draft, and isn't remembered as the last one.
    await visibility.selectOption("direct");
    await page.reload();
    await expect(visibility).toHaveValue("direct");
    expect(await page.evaluate(() => localStorage.getItem("feditap.visibility"))).toBeNull();
    await page.fill("#post-text", "For followers");
    await visibility.selectOption("private");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("(followers only)");
    await expect(visibility).toHaveValue("private");
    await page.reload();
    await expect(visibility).toHaveValue("private");
    await page.fill("#post-text", "For everyone nearby");
    await visibility.selectOption("unlisted");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("(unlisted)");
    await expect(visibility).toHaveValue("unlisted");
    const [first, second] = await received(page);
    expect(first.visibility).toBe("private");
    expect(second.visibility).toBe("unlisted");
  });

  test("a choice the next account can't send is never widened: it asks, and keeps the choice", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await addAccount(page, "alice");
    await circle(page, "mario").click();
    await page.click("#tab-post");
    await page.selectOption("#post-visibility", "direct");
    await page.fill("#post-text", "Just for you");
    // A second switch this soon after the first is taken for a double tap.
    await page.waitForTimeout(500);
    await circle(page, "alice").click();
    await expect(page.locator("#post-visibility")).toHaveValue("");
    await expect(page.locator("#post-visibility-note")).toHaveText(
      "“Mentioned people only” can’t be used here. Choose who can see this.",
    );
    await expect(page.locator("#post-send")).toBeDisabled();
    // A reload on this account doesn't widen it either.
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("Just for you");
    await expect(page.locator("#post-send")).toBeDisabled();
    await circle(page, "mario").click();
    await expect(page.locator("#post-visibility")).toHaveValue("direct");
    await expect(page.locator("#post-visibility-note")).toHaveText("");
    await expect(page.locator("#post-send")).toBeEnabled();
  });

  test("the last visibility sent isn't widened for an account that can't send it", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await addAccount(page, "alice");
    await circle(page, "mario").click();
    await page.click("#tab-post");
    await page.selectOption("#post-visibility", "direct");
    await page.fill("#post-text", "Psst");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("(mentioned people only)");
    await circle(page, "alice").click();
    await page.fill("#post-text", "Next");
    await expect(page.locator("#post-send")).toBeDisabled();
    await page.selectOption("#post-visibility", "private");
    await expect(page.locator("#post-send")).toBeEnabled();
  });

  test("a chosen visibility and language survive a reload before anything is written", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await page.click("#tab-post");
    await page.selectOption("#post-visibility", "private");
    await page.selectOption("#post-language", "lv");
    await page.reload();
    await expect(page.locator("#post-visibility")).toHaveValue("private");
    await expect(page.locator("#post-language")).toHaveValue("lv");
    await expect(page.locator("#post-status")).toHaveText("");
  });

  test("an ActivityPub account offers only what it can address", async ({ page }) => {
    await signIn(page, "alice");
    await page.click("#tab-post");
    await expect(page.locator("#post-visibility option")).toHaveText([
      "Public",
      "Unlisted",
      "Followers only",
    ]);
    await page.fill("#post-text", "To my followers");
    await page.selectOption("#post-visibility", "private");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("(followers only)");
    const [create] = await received(page);
    expect(create.to).toEqual([`${profileLink(page, "alice")}/followers`]);
    expect(create.cc).toEqual([]);
  });

  test("a Mastodon-API account offers all four", async ({ page }) => {
    await signIn(page, "mario");
    await page.click("#tab-post");
    await expect(page.locator("#post-visibility option")).toHaveCount(4);
  });

  test("the Post form doesn't repeat the account: the header names it, and so does the confirmation", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await page.click("#tab-post");
    await expect(page.locator("#post-context")).toHaveCount(0);
    await expect(page.locator("#account-active")).toHaveAccessibleName(/^mario@/);
    await page.fill("#post-text", "Hello");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario@localhost");
  });

  test("the writing box starts tall and holds Add images and the length", async ({ page }) => {
    await signIn(page, "alice");
    await page.click("#tab-post");
    const field = await page.locator("#post-text").boundingBox();
    expect(field.height).toBeGreaterThan(120);
    await expect(page.locator(".box #post-add-image")).toBeVisible();
    await expect(page.locator(".box #post-count")).toHaveText("0 characters");
  });
});

test.describe("drafts and accounts", () => {
  test("images an account can't take are removed when switching to it, and said", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await addAccount(page, "alice");
    await circle(page, "mario").click();
    await page.click("#tab-post");
    await page.setInputFiles("#post-file", image("cat.png"));
    await expect(page.locator("#post-images li")).toHaveCount(1);
    // A second switch this soon after the first is taken for a double tap.
    await page.waitForTimeout(500);
    await circle(page, "alice").click();
    await expect(page.locator("#account-active")).toHaveAccessibleName(/^alice@/);
    await expect(page.locator("#post-images")).toHaveCount(0);
    await expect(page.locator("#post-add-image")).toBeDisabled();
    await expect(page.locator("#post-status")).toContainText("An image was removed");
    // Nothing left to send: an image-only draft doesn't enable Post.
    await expect(page.locator("#post-send")).toBeDisabled();
  });

  test("the words of a post draft survive a reload, and the page says what wasn't kept", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await page.click("#tab-post");
    await page.fill("#post-text", "A long draft I would hate to lose");
    await page.setInputFiles("#post-file", image("cat.png"));
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => localStorage.getItem("feditap.drafts"))).toContain(
      "A long draft",
    );
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("A long draft I would hate to lose");
    await expect(page.locator("#post-restored")).toHaveText(
      "Post draft restored. Its image wasn’t kept: add it again.",
    );
    // Sending clears what was kept.
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-status")).toHaveText("");
  });

  test("a reply draft returns for its own post only", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "My reply, mid-thought");
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.locator("#target-card")).toBeVisible();
    await expect(page.locator("#reply-restored")).toHaveText("Reply draft restored.");
    await action(page, "Reply").click();
    await expect(page.locator("#reply-text")).toHaveValue("My reply, mid-thought");
    // Another post doesn't get it.
    await page.keyboard.press("Escape");
    await page.fill("#post-url", mockUrl(page, "/notes/3"));
    await page.click("#open-link");
    await expect(page.locator("#target-card")).toBeVisible();
    await action(page, "Reply").click();
    await expect(page.locator("#reply-text")).toHaveValue("");
  });
});

test.describe("sending", () => {
  test("focus lands in the Post field after posting while a reply form is open", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await tab(page, "Post").click();
    await page.fill("#post-text", "From the other tab");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    await expect(page.locator("#post-text")).toBeFocused();
  });

  test("waits for an image the server is still processing", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Slow picture");
    await page.setInputFiles("#post-file", image("slow.png"));
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario", {
      timeout: 15000,
    });
    const log = await received(page);
    expect(log.map((entry) => entry.type)).toEqual(["Media", "Status"]);
    expect(log[1].media_ids).toEqual(["m1"]);
  });
});

test.describe("the server's limits", () => {
  const count = (page, mode = "post") => page.locator(`#${mode}-count`);

  test("a counter shows what the server allows, counting links and mentions as it does", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await expect(count(page)).toHaveText("0 of 500");
    await page.fill("#post-text", "Hello");
    await expect(count(page)).toHaveText("5 of 500");
    // A link counts as 23, however long it is.
    await page.fill(
      "#post-text",
      "See https://example.com/a/very/long/link/that/goes/on/and/on/and/on/and/on",
    );
    await expect(count(page)).toHaveText("27 of 500");
    // A mention counts as the user name only.
    await page.fill("#post-text", "@dana@social.example hello");
    await expect(count(page)).toHaveText("11 of 500");
    await expect(page.locator("#post-text")).toHaveAccessibleDescription(/11 of 500/);
  });

  test("past the limit it says so in words, blocks Post, and clears when trimmed", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "a".repeat(501));
    await expect(count(page)).toHaveText("1 over the limit of 500.");
    await expect(count(page)).toHaveAttribute("data-over", "");
    await expect(
      page.locator("#panel-post [role=status]", { hasText: "Over the character limit." }),
    ).toBeVisible();
    await expect(page.locator("#post-send")).toBeDisabled();
    await page.fill("#post-text", "a".repeat(500));
    await expect(count(page)).toHaveText("500 of 500");
    await expect(count(page)).not.toHaveAttribute("data-over", "");
    await expect(page.locator("#post-send")).toBeEnabled();
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    const [status] = await received(page);
    expect(status.content).toHaveLength(500);
  });

  test("a reply counts a delivery mention only for restricted visibility", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "a".repeat(500));
    await expect(count(page, "reply")).toHaveText("500 of 500");
    await expect(page.locator("#reply-send")).toBeEnabled();
    await page.selectOption("#reply-visibility", "private");
    // "@dana@social.example " counts as "@dana ", 6 characters.
    await expect(count(page, "reply")).toHaveText("6 over the limit of 500.");
    await expect(page.locator("#reply-send")).toBeDisabled();
    await page.fill("#reply-text", "a".repeat(494));
    await expect(count(page, "reply")).toHaveText("500 of 500");
    await expect(page.locator("#reply-send")).toBeEnabled();
  });

  test("an ActivityPub account has no limit, so the length alone is shown", async ({ page }) => {
    await signIn(page, "alice");
    await tab(page, "Post").click();
    await page.fill("#post-text", "a".repeat(600));
    await expect(count(page)).toHaveText("600 characters");
    await expect(page.locator("#post-send")).toBeEnabled();
  });

  test("an image over the server's size is shown, and can be resized and sent", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles("#post-file", [await noisyImage(page, "big.png"), image("small.png")]);
    await expect(page.locator("#post-images li")).toHaveCount(2);
    const card = page.locator("#post-images li").first().locator(".problem");
    await expect(card).toContainText("Image too large");
    await expect(card).toContainText("your server takes images up to 2 MB.");
    await expect(page.locator("#post-send")).toBeDisabled();
    await page.getByLabel("Description of image 1").fill("Static");
    await page.getByRole("button", { name: "Resize image 1" }).click();
    const resized = page.locator("#post-images .notice");
    await expect(resized).toContainText(/Resized from [\d.]+ MB to [\d.]+ MB\./);
    await expect(resized).toBeFocused();
    await expect(card).toHaveCount(0);
    await expect(page.getByLabel("Description of image 1")).toHaveValue("Static");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    const [first] = await received(page);
    expect(first).toMatchObject({ file: "big.png", description: "Static" });
  });

  test("a too large GIF can only be removed", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles("#post-file", {
      name: "dance.gif",
      mimeType: "image/gif",
      buffer: Buffer.alloc(3 * 1048576, 97),
    });
    await expect(page.locator("#post-images .problem")).toContainText(
      "Resizing isn’t possible for this kind",
    );
    await expect(page.getByRole("button", { name: "Resize image 1" })).toHaveCount(0);
    await page.getByRole("button", { name: "Remove image 1" }).click();
    await expect(page.locator("#post-images")).toHaveCount(0);
  });

  test("a picture that can't be read says it couldn't be resized", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles("#post-file", {
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(3 * 1048576, 97),
    });
    await page.getByRole("button", { name: "Resize image 1" }).click();
    await expect(page.locator("#post-images .problem")).toContainText("It couldn’t be resized");
    await expect(page.locator("#post-send")).toBeDisabled();
  });

  test("a kind of image the server doesn't take is refused by name", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.setInputFiles("#post-file", {
      name: "photo.heic",
      mimeType: "image/heic",
      buffer: PNG,
    });
    await expect(page.locator("#post-image-note")).toHaveText(
      "photo.heic is a HEIC image, which your server doesn’t take.",
    );
    await expect(page.locator("#post-images")).toHaveCount(0);
  });

  test("an image the server refuses is named, and the draft stays", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "With two pictures");
    await page.setInputFiles("#post-file", [image("fine.png"), image("bad.png")]);
    await page.click("#post-send");
    await expect(page.locator("#post-error")).toContainText("Image 2 (bad.png) wasn’t accepted.");
    await expect(page.locator("#post-error")).toContainText("File content type is invalid");
    await expect(page.locator("#post-text")).toHaveValue("With two pictures");
    await expect(page.locator("#post-images li")).toHaveCount(2);
    // Nothing was posted.
    expect((await types(page)).includes("Status")).toBe(false);
    // Remove the refused one and send again.
    await page.getByRole("button", { name: "Remove image 2" }).click();
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    expect((await types(page)).filter((type) => type === "Status")).toHaveLength(1);
  });

  test("the limits are saved with the account at sign-in", async ({ page }) => {
    await signIn(page, "mario");
    const limits = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((name) => name.startsWith("feditap.accounts"));
      const store = JSON.parse(localStorage.getItem(key) ?? "{}");
      return Object.values(store.accounts ?? {})[0]?.limits;
    });
    expect(limits).toMatchObject({
      characters: 500,
      images: 4,
      imageBytes: 2097152,
      urlLength: 23,
    });
  });
});

test.describe("who can see a reply", () => {
  const options = (page) => page.locator("#reply-visibility option");

  test("a reply to a public post starts as narrow as the account's default", async ({ page }) => {
    await signIn(page, "quiet");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await expect(page.locator("#reply-visibility")).toHaveValue("private");
    await expect(options(page)).toHaveCount(4);
    await page.fill("#reply-text", "Quietly");
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    const [status] = await received(page);
    expect(status.visibility).toBe("private");
    await expect(page.locator("#action-status")).toContainText("(followers only)");
  });

  test("a reply is never offered wider than its post", async ({ page }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/4");
    await action(page, "Reply").click();
    await expect(page.locator("#reply-visibility")).toHaveValue("private");
    await expect(options(page)).toHaveText(["Followers only", "Mentioned people only"]);
    await page.selectOption("#reply-visibility", "direct");
    await page.fill("#reply-text", "Hi");
    await page.click("#reply-send");
    await expect(page.locator("#reply-form")).toHaveCount(0);
    const [status] = await received(page);
    expect(status).toMatchObject({ visibility: "direct", content: "@zed@social.example Hi" });
  });

  test("the last post's visibility doesn't carry over to a reply", async ({ page }) => {
    await signIn(page, "mario");
    await page.click("#tab-post");
    await page.fill("#post-text", "Followers");
    await page.selectOption("#post-visibility", "private");
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    await page.click("#tab-react");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await expect(page.locator("#reply-visibility")).toHaveValue("public");
  });
});

test.describe("drafts are never lost or left behind", () => {
  const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("feditap.drafts")));

  test("a post draft comes back with its visibility", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Only for the people I follow");
    await page.selectOption("#post-visibility", "private");
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("Only for the people I follow");
    await expect(page.locator("#post-visibility")).toHaveValue("private");
  });

  test("a saved reply draft survives a start-up whose lookup fails, and returns for its post", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await openLink(page, "/notes/1");
    await action(page, "Reply").click();
    await page.fill("#reply-text", "Do not lose me");
    await page.waitForTimeout(700);
    // Reload on a link the server can't open: the reply isn't put back, but it isn't thrown away either.
    await page.goto(`/?url=${encodeURIComponent(mockUrl(page, "/notes/404"))}`);
    await expect(page.locator("#lookup-error")).toBeVisible();
    await page.waitForTimeout(700);
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    expect((await stored(page)).reply.text).toBe("Do not lose me");
    // Its own post opens later, in the same visit: it returns.
    await page.fill("#post-url", mockUrl(page, "/notes/1"));
    await page.click("#open-link");
    await expect(page.locator("#target-card")).toBeVisible();
    await expect(page.locator("#reply-restored")).toHaveText("Reply draft restored.");
    await action(page, "Reply").click();
    await expect(page.locator("#reply-text")).toHaveValue("Do not lose me");
  });

  test("a post draft survives a start-up that ended before it finished", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Mid-thought");
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("Mid-thought");
    // Leaving again straight away must not erase it.
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    expect((await stored(page)).post.text).toBe("Mid-thought");
  });

  test("a restored draft can be discarded from its notice, after asking", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Never mind");
    // Words just typed have no notice, so nothing to discard from.
    await expect(page.getByRole("button", { name: "Discard draft" })).toHaveCount(0);
    await page.selectOption("#post-language", "lv");
    await page.reload();
    const notice = page
      .locator("#post-form .notice")
      .filter({ has: page.locator("#post-restored") });
    await expect(page.locator("#post-restored")).toHaveText("Post draft restored.");
    await notice.getByRole("button", { name: "Discard draft" }).click();
    await expect(page.locator("#post-restored")).toHaveText("Discard this draft?");
    await expect(notice.getByRole("button", { name: "Keep" })).toBeFocused();
    await notice.getByRole("button", { name: "Keep" }).click();
    await expect(page.locator("#post-text")).toHaveValue("Never mind");
    await notice.getByRole("button", { name: "Discard draft" }).click();
    await notice.getByRole("button", { name: "Discard", exact: true }).click();
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-text")).toBeFocused();
    await expect(page.locator("#post-language")).toHaveValue("");
    await expect(page.locator("#post-restored")).toHaveText("");
    await page.reload();
    await expect(page.locator("#post-text")).toHaveValue("");
    await expect(page.locator("#post-restored")).toHaveText("");
  });

  test("the restored notice goes once the draft is emptied by hand", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Old words");
    await page.reload();
    await expect(page.locator("#post-restored")).toHaveText("Post draft restored.");
    await page.fill("#post-text", "");
    await expect(page.locator("#post-restored")).toHaveText("");
  });

  test("removing the last account clears the drafts", async ({ page }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.fill("#post-text", "Private words");
    await page.waitForTimeout(700);
    expect(await stored(page)).not.toBeNull();
    await page.click("#account-active");
    await page.locator("[data-remove]").first().click();
    await page.click("#remove-confirm");
    await expect(page.locator("main")).toHaveAttribute("data-view", "signed-out");
    await page.waitForTimeout(700);
    expect(await stored(page)).toBeNull();
  });
});

test.describe("from the second review's inline comments", () => {
  test("the paste shortcut opens React, with Paste in reach, even when Post was the last tab", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    await page.goto("/?via=shortcut-paste");
    await selected(page, "React");
    await expect(page.locator("#paste-link")).toBeFocused();
  });

  test("an accent built from two code points counts once, as the server counts it", async ({
    page,
  }) => {
    await signIn(page, "mario");
    await tab(page, "Post").click();
    const text = "é".repeat(500);
    await page.fill("#post-text", text);
    await expect(page.locator("#post-count")).toHaveText("500 of 500");
    await expect(page.locator("#post-send")).toBeEnabled();
    await page.click("#post-send");
    await expect(page.locator("#post-status")).toContainText("Posted as @mario");
    const [status] = await received(page);
    expect(status.content).toBe(text);
  });

  test("a second tab that changed nothing doesn't delete what another tab saved", async ({
    context,
    page,
  }) => {
    await signIn(page, "mario");
    const other = await context.newPage();
    await other.goto("/");
    await other.waitForSelector("#post-url");
    await other.click("#tab-post");
    await other.fill("#post-text", "Written in the other tab");
    await other.waitForTimeout(700);
    // This tab never had a draft; leaving it must not erase the other tab's.
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("feditap.drafts")));
    expect(saved.post.text).toBe("Written in the other tab");
  });
});
