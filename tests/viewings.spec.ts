import { test, expect, type Page } from "@playwright/test";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });

const star = (p: Page, n: number) =>
  p.getByRole("radio", { name: n === 1 ? "1 star" : n + " stars" });

const reflection = (p: Page) => p.getByLabel("Post-watch note");

const row = (p: Page) => p.locator(".history-row");

async function firstViewing(p: Page) {
  await p.goto("/");
  await p.locator("article .entry").first().click();
  await p.getByLabel("Watched on").fill("2025-01-11");
  await button(p, "Mark watched").press("Enter");
  await star(p, 3).focus();
  await p.keyboard.press("ArrowRight");
  await expect(star(p, 4)).toBeChecked();
  await reflection(p).fill("Sparkling dialogue");
  await button(p, "Move to Watched").press("Enter");
  await button(p, "Watched (1)").click();
  await expect(row(p)).toContainText("My rating ★ 4/5");
}

test("same-day repeat, old note search, editing and independent removal at 320 px", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 780 });
  await firstViewing(p);
  await row(p).click();
  await expect(p.getByLabel("Private note")).toHaveValue(/Sam/);
  const listings = p.locator("details.viewing-options summary");
  await listings.press("Enter");
  await expect(button(p, "Refresh listings")).toBeVisible();
  await listings.press("Enter");
  await p.getByRole("button", { name: /Log another viewing/ }).click();
  await expect(reflection(p)).toHaveValue("");
  await expect(star(p, 4)).not.toBeChecked();
  await p.getByLabel("Watched on").fill("2025-01-11");
  await star(p, 2).check();
  await reflection(p).fill("Too slow this time");
  await button(p, "Save viewing").click();
  await expect(row(p)).toContainText("2 viewings");
  await p.reload();
  await button(p, "Watched (1)").click();
  await expect(row(p)).toHaveCount(1);
  await expect(row(p)).toContainText("2/5");
  await p.getByLabel("Search watched").fill("sparkling");
  await expect(row(p)).toContainText("4/5");
  await expect(row(p).locator("mark")).toHaveText("Sparkling");
  await row(p).click();
  await expect(reflection(p)).toHaveValue("Sparkling dialogue");
  await expect(star(p, 4)).toBeChecked();
  await star(p, 3).check();
  const selected = p.locator(".viewing-picker option:checked");
  await expect(selected).toHaveText("#1 · 2025-01-11");
  await button(p, "Clear rating").click();
  await expect(selected).toHaveText("#1 · 2025-01-11");
  await reflection(p).fill("Changed my mind");
  await reflection(p).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(button(p, "Save changes")).toBeInViewport({ ratio: 1 });
  await button(p, "Save changes").click();
  await expect(p.getByLabel("Search watched")).toBeFocused();
  await p.getByLabel("Search watched").fill("");
  await row(p).click();
  await expect(star(p, 2)).toBeChecked();
  const picker = p.locator(".viewing-picker select");
  await picker.selectOption({ index: 1 });
  await expect(reflection(p)).toHaveValue("Changed my mind");
  await expect(p.getByRole("radio", { checked: true })).toHaveCount(0);
  await button(p, "Remove viewing").click();
  await button(p, "Cancel").click();
  await expect(picker.locator("option")).toHaveCount(2);
  await button(p, "Remove viewing").click();
  await button(p, "Confirm removal").click();
  await expect(row(p)).not.toContainText("2 viewings");
  await row(p).click();
  await expect(reflection(p)).toHaveValue("Too slow this time");
  await button(p, "Mark unwatched").click();
  await button(p, "Confirm removal").click();
  await expect(p.locator("article strong").first()).toHaveText("Perfect Days");
  await expect(p.getByText(/Sam recommended/)).toBeVisible();
});

test("discard a new viewing without losing title edits or the original review", async ({
  page: p,
}) => {
  await firstViewing(p);
  await row(p).click();
  await p.getByLabel("Private note").fill("Keep title edit");
  await p.getByRole("button", { name: /Log another viewing/ }).click();
  await reflection(p).fill("Draft");
  await button(p, "Cancel new viewing").click();
  await button(p, "Keep editing").click();
  await expect(reflection(p)).toHaveValue("Draft");
  await button(p, "Cancel new viewing").click();
  await button(p, "Discard").click();
  await expect(reflection(p)).toHaveValue("Sparkling dialogue");
  await expect(p.getByLabel("Private note")).toHaveValue("Keep title edit");
  await button(p, "Save changes").click();
  await expect(row(p)).toContainText("Keep title edit");
});

test("concurrent reviews require a choice and retain the original draft", async ({
  page: p,
  context,
}) => {
  await firstViewing(p);
  await row(p).click();
  await reflection(p).fill("Local draft");
  const other = await context.newPage();
  await other.goto("/");
  await button(other, "Watched (1)").click();
  await row(other).click();
  await star(other, 1).check();
  await reflection(other).fill("Remote draft");
  await button(other, "Save changes").click();
  await expect(button(p, "Save changes")).toBeDisabled();
  await expect(reflection(p)).toHaveValue("Local draft");
  await expect(p.getByRole("dialog")).toContainText("Remote draft");
  await button(p, "Use saved review").click();
  await expect(reflection(p)).toHaveValue("Remote draft");
  await expect(star(p, 1)).toBeChecked();
});

test("a stalled repeat locks controls and reload keeps the original plus one new viewing", async ({
  page: p,
}) => {
  await firstViewing(p);
  await row(p).click();
  await p.getByRole("button", { name: /Log another viewing/ }).click();
  await p.getByLabel("Watched on").fill("");
  await star(p, 5).check();
  await p.evaluate(
    () =>
      new Promise<void>((resolve) => {
        void navigator.locks.request(
          "watchlist-preview-v1",
          () =>
            new Promise<void>((finish) => {
              window.addEventListener("finish", () => finish(), { once: true });
              resolve();
            }),
        );
      }),
  );
  try {
    await button(p, "Save viewing").click();
    await expect(p.getByRole("dialog").getByRole("status")).toHaveText("Saving…");
    await expect(star(p, 5)).toBeDisabled();
    await p.keyboard.press("Escape");
    await expect(button(p, "Save viewing")).toBeDisabled();
  } finally {
    await p.evaluate(() => window.dispatchEvent(new Event("finish")));
  }
  await expect(row(p)).toContainText("2 viewings");
  await p.reload();
  await button(p, "Watched (1)").click();
  await expect(row(p)).toContainText("Date unknown");
  await expect(row(p)).toContainText("5/5");
  expect(await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version)).toBe(2);
});

test.describe("touch queue", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 780 } });
  test("listing and title share one detail target clear of reordering controls", async ({
    page: p,
  }) => {
    await p.goto("/");
    const entry = p.locator("article .entry").first();
    for (const width of [375, 320, 560]) {
      await p.setViewportSize({ width, height: 780 });
      for (const compact of [false, true]) {
        if (compact) await button(p, "Compact view").tap();
        const controls = p.locator("article .controls").first();
        const a = (await entry.boundingBox())!,
          b = (await controls.boundingBox())!;
        expect(a.y + a.height <= b.y || a.x + a.width <= b.x).toBe(true);
        await entry.locator(".offer").tap();
        await expect(p.getByRole("dialog", { name: "Perfect Days" })).toBeVisible();
        await button(p, "Close").tap();
        if (compact) await button(p, "Compact view").tap();
      }
    }
  });
});
