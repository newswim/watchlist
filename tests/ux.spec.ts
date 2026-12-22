import { expect, test, type Page } from "@playwright/test";
import { change, type Snapshot } from "../src/lib/model.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

const firstTitle = {
  id: 42,
  type: "movie",
  title: "Arrival",
  year: "2016",
  poster: null,
  overview: "",
  tier: "Medium",
  note: "Saturday",
} as const;

// Keep the simulated account independent of parallel tests exercising the real route handlers.
async function account(page: Page, read: () => Snapshot) {
  await page.route("**/api/list", (route) => route.fulfill({ json: read() }));
  await page.goto("http://127.0.0.1:4330/");
  await page.getByLabel("Email address").fill("test@example.org");
  await button(page, "Send sign-in email").click();
  const code = page.getByLabel("Sign-in code");
  await expect(code).toBeFocused();
  await code.fill("123456");
  await button(page, "Sign in").click();
  await expect(button(page, "＋ Add title")).toBeEnabled();
}

test("a slow save locks the submitted note, then preserves it through failure and retry", async ({
  page,
}) => {
  let state: Snapshot = {
    version: 1,
    document: { items: [firstTitle], country: "", services: [] },
  };
  await account(page, () => state);
  await page.locator(".entry").click();
  const note = page.getByLabel("Private note");
  await note.fill("Friday night");
  let resume!: () => void;
  const held = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let writes = 0;
  await page.route("**/api/list", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    writes++;
    if (writes === 1) {
      await held;
      return route.fulfill({ status: 503 });
    }
    state = {
      version: state.version + 1,
      document: change(state.document, route.request().postDataJSON().command),
    };
    return route.fulfill({ json: state });
  });
  const save = button(page, "Save note");
  await save.click();
  try {
    await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Saving…");
    await expect(note).not.toBeEditable();
    await expect(save).toBeDisabled();
    await expect(button(page, "Remove")).toBeDisabled();
    await expect(button(page, "Close")).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeVisible();
  } finally {
    resume();
  }
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Could not save");
  await expect(note).toBeEditable();
  await expect(note).toHaveValue("Friday night");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toBe(2);
  await page.reload();
  await page.locator(".entry").click();
  await expect(note).toHaveValue("Friday night");
});

test("keyboard users can distinguish remakes and return from a note", async ({ page }) => {
  await page.goto("/");
  const add = button(page, "＋ Add title");
  await add.press("Enter");
  const search = page.getByLabel("Search catalog");
  await expect(search).toBeFocused();
  await search.fill("Dune");
  await expect(page.locator(".result")).toHaveCount(2);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Note (optional)")).toBeFocused();
  await page.keyboard.type("Friday");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(add).toBeFocused();
  await page.reload();
  await page.getByLabel("Search saved").fill("friday");
  const entry = page.locator("article .entry");
  await expect(entry).toContainText("1984");
  await entry.press("Enter");
  await page.keyboard.press("Escape");
  await expect(entry).toBeFocused();
});

test("country setup preserves the queue on cancel and applies Watch tonight on save", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((item) => {
    localStorage.setItem(
      "watchlist-preview-v1",
      JSON.stringify({
        version: 1,
        document: { country: "", services: [], items: [{ ...item, id: 7 }] },
      }),
    );
  }, firstTitle);
  await page.goto("/");
  await button(page, "Set country").click();
  const picker = page.getByRole("combobox", { name: "Country", exact: true });
  await expect(picker).toBeFocused();
  await page.keyboard.press("Escape");
  const tonight = button(page, "Watch tonight");
  await tonight.click();
  await expect(picker).toBeFocused();
  await button(page, "Close").click();
  await expect(tonight).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("article")).toHaveCount(1);
  await tonight.click();
  await picker.selectOption("US");
  await button(page, "Save services (0)").click();
  await expect(tonight).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("No matching titles")).toBeVisible();
  await expect(button(page, "Review services")).toBeVisible();
  await button(page, "Show all titles").click();
  await expect(page.locator("article")).toHaveCount(1);
});

test("unavailable listings never claim a definitive empty result", async ({ page }) => {
  await page.route("**/api/offers/**", (route) => route.fulfill({ status: 503 }));
  await account(page, () => ({
    version: 1,
    document: { country: "US", services: [], items: [firstTitle] },
  }));
  await button(page, "Watch tonight").click();
  await expect(page.getByText("No confirmed matches")).toBeVisible();
  await expect(page.getByText("No matching titles")).toHaveCount(0);
  await expect(button(page, "Show full list to reorder ↗")).toHaveCount(0);
  await page.route("**/api/offers/**", (route) =>
    route.fulfill({
      json: { checked: Date.now(), offers: [{ mode: "free", name: "Cine", id: 22 }] },
    }),
  );
  await button(page, "Retry").click();
  await expect(page.locator("article strong")).toHaveText("Arrival");
  await expect(page.getByText("No confirmed matches")).toHaveCount(0);
});

test("two tabs adding the same movie keep both notes visible until the user decides", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  for (const tab of [page, other]) {
    await tab.goto("/");
    await button(tab, "＋ Add title").click();
    await tab.getByLabel("Search catalog").fill("Arrival");
    await tab.locator(".result").click();
    await tab.locator("textarea").fill(tab === page ? "Friday" : "Saturday");
  }
  await button(other, "Save to watchlist").click();
  await expect(other.locator("dialog")).toHaveCount(0);
  await expect(page.locator("article strong").filter({ hasText: "Arrival" })).toHaveCount(1);
  await expect(page.locator("dialog")).toContainText("Saturday");
  await expect(page.locator("textarea")).toHaveValue("Friday");
  await button(page, "Keep saved note").click();
  await expect(page.locator("article").filter({ hasText: "Arrival" })).toContainText("Saturday");
  await other.close();
});

test("an explicit replacement edits a concurrent add instead of duplicating the movie", async ({
  page,
}) => {
  await page.goto("/");
  await button(page, "＋ Add title").click();
  await page.getByLabel("Search catalog").fill("Arrival");
  await page.locator(".result").click();
  await page.locator("textarea").fill("Friday");
  await page.evaluate((item) => {
    localStorage.setItem(
      "watchlist-preview-v1",
      JSON.stringify({
        version: 1,
        document: { country: "", services: [], items: [{ ...item, id: 7 }] },
      }),
    );
    window.dispatchEvent(new Event("storage"));
  }, firstTitle);
  await expect(page.locator("dialog")).toContainText("Saturday");
  await button(page, "Replace saved note").click();
  const conflict = page.getByText(/changed elsewhere/);
  await expect(conflict).toBeVisible();
  await button(page, "Replace saved note").click();
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.reload();
  const entry = page.locator("article").filter({ hasText: "Arrival" });
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText("Friday");
});

test("at double content size, short titles have room above the provider and controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/");
  await page.addStyleTag({ content: "html { zoom: 2 }" });
  const row = page.locator("article").first();
  await expect(row.locator("strong")).toHaveText("Perfect Days");
  const title = await row.locator("strong").boundingBox();
  const controls = await row.locator(".controls").boundingBox();
  expect(title!.y + title!.height).toBeLessThanOrEqual(controls!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("dropdowns balance label and chevron insets, including compact rows", async ({ page }) => {
  await page.goto("/");

  async function checkInset(name: string) {
    const field = page.getByRole("combobox", { name });
    await expect(field).toBeVisible();
    const spacing = await field.evaluate((select) => {
      const box = select.getBoundingClientRect();
      const icon = select.parentElement!.querySelector("svg")!.getBoundingClientRect();
      const style = getComputedStyle(select);
      const inset = box.right - icon.right;
      return {
        inset,
        difference: Math.abs(inset - parseFloat(style.paddingLeft)),
        gap: parseFloat(style.paddingRight) - inset - icon.width,
        centered: Math.abs(icon.y + icon.height / 2 - box.y - box.height / 2) < 1,
        clickable:
          document.elementFromPoint(icon.x + icon.width / 2, icon.y + icon.height / 2) === select,
      };
    });
    expect(spacing.inset).toBeGreaterThanOrEqual(7);
    expect(spacing.difference).toBeLessThanOrEqual(2);
    expect(spacing.gap).toBeGreaterThanOrEqual(7);
    expect(spacing.centered && spacing.clickable).toBe(true);
  }

  await checkInset("Title type");
  await checkInset("Priority for Perfect Days");
  await page.setViewportSize({ width: 320, height: 860 });
  await button(page, "Compact view").click();
  await checkInset("Title type");
  await checkInset("Priority for Perfect Days");
  await button(page, "US · Services").click();
  await checkInset("Country");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(page.getByLabel("Country")).toHaveCSS("appearance", "auto");
  await expect(page.locator("dialog .select svg")).toBeHidden();
});
