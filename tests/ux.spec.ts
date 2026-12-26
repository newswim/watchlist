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

test("only a click fully outside title details dismisses them and restores focus", async ({
  page,
}) => {
  await account(page, () => ({
    version: 1,
    document: { items: [firstTitle], country: "", services: [] },
  }));
  const entry = page.locator(".entry");
  const dialog = page.getByRole("dialog");
  await entry.click();
  await dialog.click({ position: { x: 12, y: 24 } });
  await expect(dialog).toBeVisible();
  await page.mouse.down();
  await page.mouse.move(4, 4);
  await page.mouse.up();
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toHaveCount(0);
  await expect(entry).toBeFocused();
});

test("outside clicks dismiss library dialogs and return focus to the opener", async ({ page }) => {
  await page.goto("/");
  const dialog = page.getByRole("dialog");
  for (const name of ["＋ Add title", "Import / export", "US · Services", "Credits", "Changelog"]) {
    const opener = name.startsWith("Changelog")
      ? page.getByRole("button", { name: /^Changelog/ })
      : button(page, name);
    await opener.click();
    await expect(dialog).toBeVisible();
    if (name === "＋ Add title") {
      await page.getByLabel("Search catalog").fill("Dune");
      await expect(page.locator(".result")).toHaveCount(2);
    }
    await dialog.click({ position: { x: 10, y: 10 } });
    await expect(dialog).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test("an outside tap dismisses only the top confirmation", async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  try {
    await page.goto("/");
    await page.locator(".entry").first().tap();
    await page.getByLabel("Private note").fill("Keep this draft");
    await button(page, "Mark watched").tap();
    await expect(button(page, "Move to Watched")).toBeVisible();
    await page.touchscreen.tap(4, 240);
    await expect(button(page, "Move to Watched")).toHaveCount(0);
    await expect(page.getByLabel("Private note")).toHaveValue("Keep this draft");
    await page.touchscreen.tap(4, 240);
    await expect(button(page, "Discard")).toBeVisible();
    await page.touchscreen.tap(4, 240);
    await expect(button(page, "Discard")).toHaveCount(0);
    await expect(page.getByLabel("Private note")).toHaveValue("Keep this draft");
  } finally {
    await page.close();
  }
});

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
  const save = button(page, "Save changes");
  await save.click();
  try {
    await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Saving…");
    await expect(note).not.toBeEditable();
    await expect(save).toBeDisabled();
    await expect(button(page, "Remove")).toBeDisabled();
    await expect(button(page, "Close")).toBeDisabled();
    await page.mouse.click(4, 4);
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
  await expect(page.locator(".match-count")).toContainText("Confirmed 0 of 1 title");
  await expect(page.getByText("No matching titles")).toHaveCount(0);
  await expect(button(page, "Show full list to reorder ↗")).toHaveCount(0);
  await page.route("**/api/offers/**", (route) =>
    route.fulfill({
      json: { checked: Date.now(), offers: [{ mode: "free", name: "Cine", id: 22 }] },
    }),
  );
  await button(page, "Retry").click();
  await expect(page.locator("article strong")).toHaveText("Arrival");
  await expect(page.getByLabel("Sort by")).toBeFocused();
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

test("compact searches can be cleared and tab hover keeps the narrow layout", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await button(p, "Compact view").click();
  const search = p.getByLabel("Search saved");
  await search.fill("Sam recommended this for a quiet Sunday.");
  const box = await search.boundingBox();
  if (!box) throw new Error("Missing search field");
  await p.mouse.click(box.x + box.width - 22, box.y + box.height / 2);
  await expect(search).toHaveValue("");
  for (const name of ["Watched (0)", "Watched"]) {
    if (name === "Watched") await button(p, "Import / export").click();
    const tab = button(p, name);
    await tab.hover();
    await expect(tab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(tab).toHaveCSS("text-decoration-line", "underline");
    expect(
      await tab.evaluate((e) =>
        Array.from(e.parentElement!.children).every(
          (sibling) =>
            Math.abs(sibling.getBoundingClientRect().y - e.getBoundingClientRect().y) < 2,
        ),
      ),
    ).toBe(true);
  }
});

test("a server conflict merges a note-only retry with the returned viewing date", async ({
  page,
}) => {
  let state: Snapshot = {
    version: 1,
    document: { items: [{ ...firstTitle, watchedOn: "2024-01-02" }], country: "", services: [] },
  };
  await account(page, () => state);
  await button(page, "Watched (1)").click();
  await page.locator(".history-row").click();
  await page.getByLabel("Private note").fill("Friday");
  let writes = 0;
  await page.route("**/api/list", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const { version, command } = route.request().postDataJSON();
    writes++;
    if (writes === 1) {
      state = {
        version: 2,
        document: { ...state.document, items: [{ ...firstTitle, watchedOn: "2024-03-01" }] },
      };
      return route.fulfill({ status: 409, json: state });
    }
    expect(version).toBe(2);
    expect(command).toMatchObject({ action: "watch", date: "2024-03-01", note: "Friday" });
    state = { version: 3, document: change(state.document, command) };
    return route.fulfill({ json: state });
  });
  const save = button(page, "Save changes");
  await save.click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("changed elsewhere");
  await expect(page.getByLabel("Watched on")).toHaveValue("2024-03-01");
  await expect(page.getByLabel("Private note")).toHaveValue("Friday");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("time")).toHaveAttribute("datetime", "2024-03-01");
  await expect(page.locator(".history-row")).toContainText("Friday");
  expect(writes).toBe(2);
});

test("detail dismissal protects a draft until an explicit discard", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const entry = page.locator(".entry").first();
  await entry.click();
  const note = page.getByLabel("Private note");
  const original = await note.inputValue();
  await note.fill("A private draft");
  await note.scrollIntoViewIfNeeded();
  await expect(button(page, "Close")).toBeInViewport();
  await page.mouse.click(3, 3);
  const keep = button(page, "Keep editing");
  await expect(keep).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath("discard.png") });
  await page.keyboard.press("Escape");
  await expect(note).toHaveValue("A private draft");
  await page.keyboard.press("Escape");
  await keep.click();
  await expect(note).toHaveValue("A private draft");
  await button(page, "Close").click();
  await button(page, "Discard").click();
  await expect(entry).toBeFocused();
  await entry.click();
  await expect(note).toHaveValue(original);
  await page.getByLabel("Recommended by").fill("Book club");
  await page.mouse.click(3, 3);
  await keep.click();
  await expect(page.getByLabel("Recommended by")).toHaveValue("Book club");
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await entry.click();
  await expect(page.getByLabel("Recommended by")).toHaveValue("Book club");
});

test("a 200-title outage retries in bounded batches and restores the original order", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ colorScheme: "dark" });
  const items = Array.from({ length: 200 }, (_, index) => ({
    ...firstTitle,
    id: index + 1,
    title: "Film " + (index + 1),
    year: String(2000 + (index % 20)),
  }));
  let active = 0,
    peak = 0;
  const attempts = new Set<string>();
  let requests = 0;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/title/**", (route) =>
    route.fulfill({ json: { genres: ["Drama"], runtime: 90 } }),
  );
  await page.route("**/api/offers/**", async (route) => {
    const url = new URL(route.request().url());
    requests++;
    if (!url.searchParams.has("refresh")) return route.fulfill({ status: 503 });
    active++;
    peak = Math.max(peak, active);
    attempts.add(url.pathname);
    try {
      if (attempts.size > 12) await hold;
      await route.fulfill({
        json: {
          checked: Date.now(),
          offers: url.pathname.endsWith("-199-US") ? [{ mode: "free", name: "Cine", id: 22 }] : [],
        },
      });
    } finally {
      active--;
    }
  });
  await account(page, () => ({ version: 1, document: { country: "US", services: [], items } }));
  await button(page, "Watch tonight").click();
  await expect(page.locator(".coverage")).toContainText("200 unverified", { timeout: 20000 });
  const start = Date.now();
  await button(page, "Retry").click();
  try {
    await expect(button(page, "Retrying listings…")).toBeDisabled();
    await button(page, "Retrying listings…").press("Enter");
    console.log("Retry feedback ms", Date.now() - start);
    await expect(page.getByRole("progressbar")).toHaveAttribute("value", "12");
    await expect(button(page, "Pick for me")).toBeDisabled();
    await expect(page.getByText("No matching titles")).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("retry.png") });
    const search = page.getByLabel("Search saved");
    await search.fill("Film 199");
    await search.fill("Film 19");
    await search.clear();
    await page.getByLabel("Sort by").focus();
    await page.getByLabel("Sort by").selectOption("Release year");
    await expect(page.locator(".match-count")).toContainText("Checking matches");
  } finally {
    release();
  }
  await expect(page.locator(".match-count")).toContainText("Showing 1 of 200", { timeout: 20000 });
  expect(attempts.size).toBe(200);
  expect(requests).toBe(400);
  await expect(page.getByLabel("Sort by")).toBeFocused();
  expect(peak).toBeLessThanOrEqual(4);
  await button(page, "Pick for me").click();
  await expect(page.getByRole("dialog", { name: "Film 199", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Show full list to reorder ↗").click();
  await expect(page.locator("article strong")).toHaveText(items.map((i) => i.title));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test("a disconnected save keeps both drafts through cancellation and a retry", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 680 });
  let state: Snapshot = {
    version: 1,
    document: { country: "", services: [], items: [firstTitle] },
  };
  await account(page, () => state);
  let attempts = 0;
  await page.route("**/api/list", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    if (++attempts === 1) return route.abort("internetdisconnected");
    state = {
      version: 2,
      document: change(state.document, route.request().postDataJSON().command),
    };
    await route.fulfill({ json: state });
  });
  const entry = page.locator(".entry");
  const note = "Friday. ".repeat(250);
  await entry.click();
  await page.getByLabel("Recommended by").fill("Film club");
  await page.getByLabel("Private note").fill(note);
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Could not save");
  const jump = button(page, "Go to Save changes");
  await expect(jump).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("disconnected.png") });
  await expect(jump).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Save changes")).toBeFocused();
  await expect(button(page, "Save changes")).toBeInViewport({ ratio: 1 });
  expect(attempts).toBe(1);
  await page.screenshot({ path: testInfo.outputPath("returned.png") });
  expect(state.version).toBe(1);
  await page.keyboard.press("Escape");
  await button(page, "Keep editing").press("Enter");
  await button(page, "Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(attempts).toBe(2);
  expect(state.document.items).toMatchObject([{ note, source: "Film club" }]);
  await page.reload();
  await entry.click();
  await expect(page.getByLabel("Recommended by")).toHaveValue("Film club");
  await expect(page.getByLabel("Private note")).toHaveValue(note);
});

test("a touch outside details closes only clean edits at phone width", async ({
  browser,
  baseURL,
}, testInfo) => {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 375, height: 812 },
    baseURL,
    colorScheme: "dark",
  });
  try {
    await page.goto("/");
    const entry = page.locator(".entry").first();
    await entry.tap();
    await page.touchscreen.tap(4, 240);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await entry.tap();
    await page.getByLabel("Watched on").fill("2024-01-02");
    await page.touchscreen.tap(4, 240);
    await button(page, "Keep editing").tap();
    await expect(page.getByLabel("Watched on")).toHaveValue("2024-01-02");
    const save = button(page, "Save note and source");
    await expect(save).toHaveAccessibleDescription(/without the date/);
    await save.scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath("date.png") });
    await button(page, "Go to Mark watched").tap();
    await expect(button(page, "Mark watched")).toBeFocused();
    await expect(button(page, "Mark watched")).toBeInViewport({ ratio: 1 });
    await expect(page.getByLabel("Watched on")).toHaveValue("2024-01-02");
    await page.screenshot({ path: testInfo.outputPath("mark.png") });
    await button(page, "Mark watched").tap();
    await button(page, "Move to Watched").tap();
    await button(page, "Watched (1)").tap();
    await expect(page.locator(".history-row time")).toHaveAttribute("datetime", "2024-01-02");
  } finally {
    await page.close();
  }
});

test("date navigation repairs an invalid date and never writes on its own", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.locator(".entry").first().click();
  const date = page.getByLabel("Watched on");
  await date.fill("2999-01-01");
  await button(page, "Go to Watched on").press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toBeInViewport({ ratio: 1 });
  await date.fill("2024-02-29");
  await button(page, "Go to Mark watched").press("Enter");
  await expect(button(page, "Mark watched")).toBeFocused();
  await expect(date).toHaveValue("2024-02-29");
  expect(await page.evaluate(() => localStorage.getItem("watchlist-preview-v1"))).toBeNull();
});

for (const action of ["Mark watched", "Mark unwatched", "Confirm removal"]) {
  test("failure shortcut only focuses " + action, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const history = action === "Mark unwatched";
    const item = {
      ...firstTitle,
      overview: "Long description. ".repeat(90),
      watchedOn: history ? "2024-01-01" : undefined,
    };
    await account(page, () => ({
      version: 1,
      document: { country: "", services: [], items: [item] },
    }));
    if (history) await button(page, "Watched (1)").click();
    await page.locator(".entry").click();
    let writes = 0;
    await page.route("**/api/list", (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      writes++;
      return route.fulfill({ status: 503 });
    });
    if (action === "Confirm removal") await button(page, "Remove").click();
    const target = button(page, action);
    await target.click();
    if (action === "Mark watched") await button(page, "Move to Watched").click();
    const shortcut = button(page, "Go to " + action);
    await expect(shortcut).toBeInViewport();
    await shortcut.click();
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport({ ratio: 1 });
    expect(writes).toBe(1);
  });
}

test("MDBList consent preserves drafts, refreshes and follows the account across devices", async ({
  page,
  browser,
  context,
}, testInfo) => {
  const state: Snapshot = {
    version: 1,
    document: { country: "", items: [firstTitle], services: [] },
  };
  const open = async (p: Page) => {
    await p.locator(".entry").click();
    await button(p, "MDBList scores and settings").click();
  };
  const origin = "http://127.0.0.1:4330";
  let cancel = true;
  await context.route("https://mdblist.com/oauth/authorize/**", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("redirect_uri")).toBe(origin + "/api/mdblist/callback");
    const callback = new URL(params.get("redirect_uri")!);
    callback.searchParams.set("state", params.get("state")!);
    if (!cancel) callback.searchParams.set("code", params.get("code_challenge")!);
    else callback.searchParams.set("error", "access_denied");
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await account(page, () => state);
  await page.locator(".entry").click();
  await page.getByLabel("Private note").fill("Unsent edit");
  const info = button(page, "MDBList scores and settings");
  await info.press("Enter");
  const link = button(page, "Connect MDBList");
  await expect(link).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("connect.png") });
  await link.click();
  await expect(page.getByText(/Connection cancelled/)).toBeVisible();
  cancel = false;
  await link.click();
  const rating = page.getByRole("link", { name: /Letterboxd 4.3/ });
  await expect(rating).toBeVisible();
  await expect(page.getByLabel("Private note")).toHaveValue("Unsent edit");
  await page.reload();
  await page.locator(".entry").click();
  await expect(rating).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("linked.png") });
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    "fixture-token",
  );
  const phone = await browser.newPage({ hasTouch: true, viewport: { width: 375, height: 812 } });
  try {
    await account(phone, () => state);
    await open(phone);
    await expect(phone.getByText(/Data via MDBList/)).toBeVisible();
    await button(phone, "Disconnect MDBList").tap();
    await expect(phone.getByRole("dialog", { name: "MDBList settings" })).toBeHidden();
    await page.reload();
    await open(page);
    await expect(link).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(link).toBeHidden();
    await expect(page.getByLabel("Private note")).toBeVisible();
  } finally {
    await phone.close();
  }
});

test("MDBList binds consent to the account, origin and state", async ({ request }) => {
  const origin = "http://127.0.0.1:4330";
  const post = (data: object, user = "fixture", from = origin) =>
    request.post(origin + "/api/mdblist", {
      headers: { Origin: from, Authorization: user ? "Bearer " + user : "" },
      data,
    });
  const start = { action: "start" };
  expect((await post(start, "")).status()).toBe(401);
  expect(await (await post(start, "fixture", "https://example.org")).json()).toEqual({
    status: "disabled",
  });
  const response = await post(start);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const { state, ticket, url } = await response.json();
  const finish = {
    action: "finish",
    state,
    ticket,
    code: new URL(url).searchParams.get("code_challenge"),
  };
  expect(await (await post(finish, "other")).json()).toEqual({ status: "expired" });
  expect(await (await post({ ...finish, state: "a".repeat(43) })).json()).toEqual({
    status: "expired",
  });
});

test("title details lock a scrolled queue until the last dialog closes", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  await page.goto("/");
  const entry = page.locator(".entry").first();
  await entry.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const offset = () => page.evaluate(() => scrollY);
  const before = await offset();
  expect(before).toBeGreaterThan(0);
  await entry.press("Enter");
  const detail = page.locator(".title-detail");
  await expect(button(page, "Close")).toBeFocused();
  await expect(detail).toHaveCSS("width", "640px");
  await expect(detail.locator(".synopsis")).toHaveCSS("font-size", "16px");
  await expect(detail.locator(".sources a").last()).toHaveAccessibleName(/^Rotten Tomatoes/);
  await page.screenshot({ path: info.outputPath("wide.png") });
  await button(page, "MDBList scores and settings").click();
  await page.keyboard.press("Escape");
  await expect(detail).toBeVisible();
  await page.mouse.move(640, 350);
  await page.mouse.wheel(0, 1500);
  await expect.poll(() => detail.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.mouse.move(4, 350);
  await page.mouse.wheel(0, 500);
  await page.getByLabel("Private note").fill("Keep my place");
  await page.keyboard.press("Escape");
  await expect(button(page, "Keep editing")).toBeFocused();
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Private note")).toHaveValue("Keep my place");
  expect(await offset()).toBe(before);
  await page.keyboard.press("Escape");
  await button(page, "Discard").click();
  await expect(entry).toBeFocused();
  expect(await offset()).toBe(before);
  await page.mouse.wheel(0, 200);
  await expect.poll(offset).toBeGreaterThan(before);
});

test("details reflow with enlarged text and long titles", async ({ page }, info) => {
  await page.setViewportSize({ width: 720, height: 900 });
  await account(page, () => ({
    version: 1,
    document: {
      country: "",
      services: [],
      items: [
        {
          ...firstTitle,
          title: "A very long title ".repeat(6),
          overview: "A synopsis. ".repeat(30),
        },
      ],
    },
  }));
  await page.addStyleTag({ content: "html {zoom:2}" });
  await page.locator(".entry").first().click();
  const detail = page.locator(".title-detail");
  await expect(detail).toBeVisible();
  expect(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(detail.locator("header")).toHaveCSS("position", "static");
  expect(await detail.locator("h2").evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(
    true,
  );
  await page.screenshot({ path: info.outputPath("double.png") });
  await button(page, "Save changes").focus();
  await expect(button(page, "Save changes")).toBeInViewport({ ratio: 1 });
});

test("detail posters expand on demand without losing drafts or covering ratings", async ({
  page,
}, info) => {
  let scoreRequests = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/mdblist")) scoreRequests++;
  });
  let large = 0;
  await page.route("**/_next/image**", (r) => {
    if (decodeURIComponent(r.request().url()).includes("w780")) large++;
    return r.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="450"><rect width="300" height="450" fill="teal"/></svg>',
    });
  });
  await page.route("**/api/title/**", (r) =>
    r.fulfill({
      json: {
        classification: "PG",
        score: 7.6,
        runtime: 92,
        genres: ["Comedy", "Drama", "Romance"],
      },
    }),
  );
  await page.route("**/api/mdblist", (r) =>
    r.fulfill({
      json: {
        status: "connected",
        ratings: [
          { source: "letterboxd", value: 4.1 },
          { source: "tomatoes", value: 100 },
        ],
      },
    }),
  );
  await account(page, () => ({
    version: 1,
    document: {
      country: "US",
      services: [],
      items: [
        { ...firstTitle, poster: "/fixture.jpg", overview: "A linguist makes first contact." },
      ],
    },
  }));
  const entry = page.locator("article .entry");
  await entry.hover();
  await entry.focus();
  await page.keyboard.press("Tab");
  await expect(page.locator("article select")).toBeFocused();
  expect(scoreRequests).toBe(0);
  await entry.locator(".offer").click();
  await expect.poll(() => scoreRequests).toBe(1);
  const detail = page.locator("dialog.title-detail").first();
  await expect(detail.locator(".genre-chips span")).toHaveText(["Comedy", "Drama", "Romance"]);
  await expect(page.getByRole("link", { name: "Rotten Tomatoes 100%" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Letterboxd 4.1/5" })).toBeVisible();
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 750 });
    expect(await detail.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(
      await detail.evaluate(
        (el) =>
          el.querySelector(".viewing-options")!.getBoundingClientRect().bottom <=
          el.querySelector(".watch-actions")!.getBoundingClientRect().top,
      ),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath("poster" + width + ".png") });
  }
  expect(large).toBe(0);
  await page.getByLabel("Private note").fill("Keep this draft");
  const trigger = button(page, "Expand poster for Arrival");
  await trigger.press("Enter");
  await expect(page.getByRole("dialog", { name: "Poster" })).toBeVisible();
  await expect.poll(() => large).toBeGreaterThan(0);
  const viewer = page.locator("body > dialog.poster-viewer");
  await expect(viewer).toHaveCSS("width", "320px");
  await expect(viewer).toHaveCSS("height", "750px");
  await expect(detail.locator("dialog")).toHaveCount(0);
  await expect(button(page, "Close poster")).toBeFocused();
  const poster = viewer.locator("img");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(async () => Math.round((await poster.boundingBox())!.height)).toBe(720);
  await button(page, "Zoom in").click();
  await expect(button(page, "Fit poster")).toHaveText("150%");
  await expect.poll(async () => Math.round((await poster.boundingBox())!.height)).toBe(1080);
  await button(page, "Zoom out").click();
  await expect(button(page, "Zoom out")).toBeDisabled();
  await page.setViewportSize({ width: 320, height: 750 });
  for (let i = 0; i < 4; i++) await button(page, "Zoom in").click();
  await expect(button(page, "Zoom in")).toBeDisabled();
  expect(
    await viewer
      .locator(".poster-viewport")
      .evaluate((el) => el.scrollLeft > 0 && el.scrollTop > 0),
  ).toBe(true);
  await button(page, "Fit poster").click();
  await expect(button(page, "Fit poster")).toHaveText("100%");
  await expect(poster).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(page.getByLabel("Private note")).toHaveValue("Keep this draft");
  await trigger.click();
  await page.mouse.click(2, 250);
  await expect(page.getByRole("dialog", { name: "Poster" })).toBeHidden();
  await expect(detail).toBeVisible();
});
