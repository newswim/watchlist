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
  await button(p, "Watched (1)").click();
  await p.getByLabel("Search watched").fill("podcast");
  await p.locator(".history-row").click();
  await expect(p.getByLabel("Recommended by")).toHaveValue("Cinema podcast");
});
