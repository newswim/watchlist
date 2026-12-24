import { test, expect, type Page } from "@playwright/test";

const rows = (p: Page) => p.locator("article strong");

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });

test("My priorities restores a custom order after every global sort and reload", async ({
  page: p,
}) => {
  await p.goto("/");
  const sort = p.getByLabel("Sort by");
  await expect(sort).toHaveValue("My priorities");
  await button(p, "Move Severance up").click();
  await expect(rows(p).first()).toHaveText("Severance");
  await expect(p.locator(".order-status")).toContainText("position 1");
  const custom = await rows(p).allTextContents();
  const snapshot = () => p.evaluate(() => localStorage.getItem("watchlist-preview-v1"));
  const original = await snapshot();
  for (const [order, first] of [
    ["Runtime", "The Bear"],
    ["TMDB rating", "Severance"],
    ["Release year", "Perfect Days"],
    ["Date added", "Severance"],
  ]) {
    await sort.selectOption(order);
    await expect(rows(p).first()).toHaveText(first);
    await expect(p.locator("section[data-tier]")).toHaveCount(0);
    await expect(button(p, "Move Severance up")).toHaveCount(0);
    await sort.selectOption("My priorities");
    await expect(rows(p)).toHaveText(custom);
    expect(await snapshot()).toBe(original);
  }
  await sort.selectOption("Runtime");
  await p.reload();
  await expect(sort).toHaveValue("My priorities");
  await expect(rows(p)).toHaveText(custom);
});

test("runtime, genre and streaming narrow the weighted pick to one eligible episode", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await button(p, "Compact view").click();
  await button(p, "Filters").click();
  await p.getByRole("combobox", { name: "Runtime", exact: true }).selectOption("60");
  await p.getByRole("combobox", { name: "Genre", exact: true }).selectOption("Drama");
  await expect(rows(p)).toHaveText(["Severance", "The Bear"]);
  await p.getByLabel("Streaming service").selectOption({ label: "Apple TV" });
  await button(p, "Watch tonight").click();
  await expect(rows(p)).toHaveText(["Severance"]);
  await button(p, "Pick for me").press("Enter");
  const dialog = p.getByRole("dialog", { name: "Severance" });
  await expect(dialog).toContainText("50 min / ep");
  await expect(dialog).toContainText("Mystery");
  await p.keyboard.press("Escape");
  await expect(button(p, "Pick for me")).toBeFocused();
  await p.getByLabel("Streaming service").selectOption({ label: "Hulu" });
  await expect(rows(p)).toHaveCount(0);
  await expect(button(p, "Pick for me")).toBeDisabled();
  await button(p, "Show all titles").click();
  await expect(rows(p)).toHaveCount(6);
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("recommendation sources survive history and new additions sort ahead of legacy titles", async ({
  page: p,
}) => {
  await p.goto("/");
  await button(p, "＋ Add title").click();
  await p.getByLabel("Search catalog").fill("Arrival");
  await p.locator(".result").click();
  await p.getByLabel("Recommended by").fill("Film club");
  await button(p, "Save to watchlist").click();
  await expect(rows(p)).toHaveCount(7);
  await p.reload();
  await p.getByLabel("Sort by").selectOption("Date added");
  await expect(rows(p).first()).toHaveText("Arrival");
  await p.getByLabel("Search saved").fill("CLUB");
  await expect(rows(p)).toHaveText(["Arrival"]);
  await rows(p).click();
  await p.getByLabel("Recommended by").fill("Cinema podcast");
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await button(p, "Watched (1)").click();
  await p.getByLabel("Search watched").fill("podcast");
  await p.locator(".history-row").click();
  await expect(p.getByLabel("Recommended by")).toHaveValue("Cinema podcast");
});

test("phone match count, filter summary and service survive the last match", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await button(p, "Filters").click();
  const count = p.locator(".match-count");
  await expect(count).toContainText("6 of 6");
  const service = p.getByLabel("Streaming service");
  await service.selectOption({ label: "Hulu" });
  await expect(count).toContainText("Showing 1 of 6 titles");
  await expect(count).toBeInViewport({ ratio: 1 });
  await button(p, "Filters · 1").click();
  await expect(count).toContainText("Hulu");
  await button(p, "Pick for me").click();
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await expect(count).toContainText("0 of 5");
  await expect(p.getByRole("heading", { name: "No matching titles on Hulu" })).toBeVisible();
  await button(p, "Filters · 1").click();
  await expect(service.locator("option:checked")).toHaveText("Hulu");
  await button(p, "Undo").click();
  await expect(rows(p)).toHaveCount(6);
  await service.selectOption({ label: "Hulu" });
  await button(p, "Reset filters").press("Enter");
  await expect(p.getByLabel("Sort by")).toBeFocused();
  await p.getByLabel("Sort by").selectOption("Runtime");
  await button(p, "Show full list to reorder ↗").press("Enter");
  await expect(p.getByLabel("Sort by")).toBeFocused();
});

test("compact matching snippets and focus follow edits in queue and history", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await button(p, "Compact view").click();
  const search = p.getByLabel("Search saved");
  await search.fill("sunday");
  await expect(p.locator("article mark")).toHaveText("Sunday");
  await rows(p).click();
  await p.getByLabel("Recommended by").fill("Film club");
  await button(p, "Save changes").click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await search.fill("club");
  await expect(p.locator("article mark")).toHaveText("club");
  await rows(p).click();
  await p.getByLabel("Recommended by").fill("Radio");
  await button(p, "Save changes").press("Enter");
  await expect(search).toBeFocused();
  await expect(p.getByText(/no longer matches/)).toBeVisible();
  await search.fill("Radio");
  await rows(p).click();
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await button(p, "Watched (1)").click();
  const history = p.getByLabel("Search watched");
  await history.fill("Radio");
  await expect(p.locator(".history-row mark")).toHaveText("Radio");
  await p.locator(".history-row").click();
  await p.getByLabel("Recommended by").fill("Alex");
  await button(p, "Save changes").click();
  await expect(history).toBeFocused();
  await expect(p.getByText(/no longer matches/)).toBeVisible();
});

test("long source comparisons stay within a narrow editor", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await rows(p).first().click();
  await p.getByLabel("Recommended by").fill("A".repeat(150));
  await button(p, "Save changes").click();
  const dialog = p.getByRole("dialog");
  await expect(dialog).toHaveCount(0);
  await rows(p).first().click();
  await p.getByLabel("Recommended by").fill("B");
  await expect(dialog.getByText(/Saved source/)).toBeVisible();
  expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test("concurrent additions name the fields being replaced and preserve untouched notes", async ({
  page: p,
  context,
}) => {
  const other = await context.newPage();
  for (const tab of [p, other]) {
    await tab.goto("/");
    await button(tab, "＋ Add title").click();
    await tab.getByLabel("Search catalog").fill("Arrival");
    await tab.locator(".result").click();
    await tab.getByLabel("Recommended by").fill(tab === p ? "Film club" : "Radio");
  }
  await other.getByLabel("Note (optional)").fill("Friday");
  await button(other, "Save to watchlist").click();
  await expect(button(p, "Keep saved source")).toBeVisible();
  await p.getByLabel("Note (optional)").fill("Saturday");
  await expect(button(p, "Replace saved note and source")).toBeVisible();
  await p.getByLabel("Note (optional)").fill("");
  const replace = button(p, "Replace saved source");
  await replace.click();
  await expect(p.getByText(/changed elsewhere/)).toBeVisible();
  await replace.click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await p.reload();
  await p.getByLabel("Search saved").fill("club");
  await rows(p).click();
  await expect(p.getByLabel("Private note")).toHaveValue("Friday");
  await expect(p.getByLabel("Recommended by")).toHaveValue("Film club");
});
