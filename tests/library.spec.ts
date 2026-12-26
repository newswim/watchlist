import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });

test("watched series survive reload, accept a date edit and return to the queue", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await p.getByText("Severance", { exact: true }).last().click();
  await p.getByLabel("Private note").fill("Friday finale");
  await p.getByLabel("Watched on").fill("");
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await expect(p.locator("article strong")).toHaveCount(5);
  await button(p, "Undo").click();
  await expect(p.locator("article strong").nth(1)).toHaveText("Severance");
  await p.locator("article strong").nth(1).click();
  await p.getByLabel("Watched on").fill("");
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await button(p, "Watched (1)").click();
  await expect(button(p, "Watched (1)")).toBeFocused();
  await expect(p.getByText("Date unknown")).toBeVisible();
  await p.reload();
  await button(p, "Watched (1)").click();
  await p.getByLabel("Search watched").fill("FINALE");
  await p.locator(".history-row").click();
  await expect(p.getByLabel("Private note")).toHaveValue("Friday finale");
  await expect(p.getByRole("link", { name: /Letterboxd/ })).toHaveCount(0);
  await p.getByLabel("Watched on").fill("2025-01-01");
  await button(p, "Save changes").click();
  await expect(p.locator("time")).toHaveAttribute("datetime", "2025-01-01");
  await p.locator(".history-row").click();
  await button(p, "Mark unwatched").click();
  await expect(p.getByLabel("Priority for Severance")).toHaveValue("High");
  await expect(p.locator("article strong")).toHaveCount(6);
  await expect(p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).resolves.toBe(
    true,
  );
});

test("CSV preview is reversible and exports include film IDs without notes", async ({
  page: p,
}) => {
  await p.goto("/");
  const file = {
    name: "watched.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "tmdbID,Name,Year,WatchedDate\n329865,Arrival,2016,2024-03-01\n,Arrival,2016,\n,Severance,2022,\n,Aftersun,2022,",
    ),
  };
  for (const confirm of [false, true]) {
    await button(p, "Import / export").click();
    await button(p, "Watched").click();
    await p.getByLabel("Choose CSV").setInputFiles(file);
    await expect(p.getByText("1 matched · 3 skipped")).toBeVisible();
    await expect(p.getByText(/Series unsupported/)).toBeVisible();
    await expect(p.locator(".matches li").filter({ hasText: "Duplicate" })).toHaveCount(2);
    if (!confirm) {
      await button(p, "Close").click();
      await expect(button(p, "Watched (0)")).toBeVisible();
    } else await button(p, "Import 1 to watched").click();
  }
  await expect(p.locator(".history-row")).toContainText("Arrival");
  await button(p, "Import / export").click();
  for (const name of ["watchlist.csv", "watched.csv"]) {
    const download = p.waitForEvent("download");
    await button(p, "↓ " + name).click();
    const file = await download;
    const csv = await readFile(await file.path(), "utf8");
    expect(csv).not.toMatch(/Sam recommended|Severance|Private note/);
    expect(csv).toContain(
      name === "watched.csv" ? "329865,Arrival,2016,2024-03-01" : '655,"Paris, Texas",1984',
    );
  }
});

test("personal scores are opt-in, recover from failure and disappear on reload", async ({
  page: p,
}) => {
  let calls = 0;
  await p.route("https://api.mdblist.com/**", async (route) => {
    const u = new URL(route.request().url());
    expect(u.pathname).toBe("/tmdb/movie/976893/");
    expect(u.searchParams.get("apikey")).toBe("test-fixture");
    calls++;
    if (calls === 1)
      return route.fulfill({ status: 429, headers: { "Access-Control-Allow-Origin": "*" } });
    return route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        ratings: [
          { source: "letterboxd", value: 4.1 },
          { source: "tomatoes", value: 97 },
          { source: "audience", value: 84 },
        ],
      },
    });
  });
  await p.goto("/");
  await p.locator("article strong").first().click();
  await expect(p.getByRole("link", { name: /Letterboxd/ })).toHaveAttribute(
    "href",
    "https://letterboxd.com/tmdb/976893",
  );
  expect(calls).toBe(0);
  await button(p, "MDBList scores and settings").click();
  await p.getByLabel("MDBList API key").fill("test-fixture");
  await button(p, "Show scores").click();
  await expect(p.getByText(/limit reached/)).toBeVisible();
  await button(p, "Retry").click();
  await expect(p.getByRole("link", { name: /Letterboxd 4.1/ })).toBeVisible();
  await expect(p.getByRole("link", { name: /Rotten Tomatoes 97%/ })).toBeVisible();
  await button(p, "MDBList scores and settings").click();
  await expect(p.getByText("Data via MDBList")).toBeVisible();
  expect(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    "test-fixture",
  );
  await p.reload();
  await p.locator("article strong").first().click();
  await button(p, "MDBList scores and settings").click();
  await expect(p.getByText("Connect MDBList for scores")).toBeVisible();
  expect(calls).toBe(2);
});

test("release notes are available from both footers", async ({ page: p }) => {
  for (const url of ["/", "http://127.0.0.1:4330/"]) {
    await p.goto(url);
    await p.locator("footer").getByRole("button", { name: "Changelog v1.3.1" }).click();
    await expect(p.getByText("v1.2.2 · Clearer title details")).toBeVisible();
    await expect(p.getByText("v1.1.1 · Safer watched dates")).toBeVisible();
    await expect(p.getByRole("dialog", { name: "Changelog" })).toContainText(
      "Your viewing history",
    );
    await p.keyboard.press("Escape");
    await expect(p.getByRole("dialog")).toHaveCount(0);
  }
});

const dateInput = (p: Page) => p.getByLabel("Watched on");

const saveHistory = (p: Page) => button(p, "Save changes");

async function openHistory(p: Page) {
  await button(p, "Watched (1)").click();
  await p.locator(".history-row").click();
}

async function startHistory(p: Page) {
  await p.goto("/");
  await p.locator("article strong").first().click();
  await dateInput(p).fill("2024-01-02");
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await openHistory(p);
}

test("a partial native date never becomes a blank history entry or export", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 812 });
  await p.goto("/");
  await p.locator("article strong").first().click();
  const field = dateInput(p);
  const note = p.getByLabel("Private note");

  async function removeSegment(index: number, action: string) {
    await field.focus();
    for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowLeft");
    for (let i = 0; i < index; i++) await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Backspace");
    expect(await field.evaluate((el: HTMLInputElement) => el.validity.badInput)).toBe(true);
    await button(p, action).click();
    await expect(field).toBeFocused();
    await expect(p.getByText("Complete the date or clear it entirely.")).toBeVisible();
    await expect(note).toHaveValue("Friday");
  }

  await note.fill("Friday");
  await field.fill("2024-01-02");
  await removeSegment(1, "Mark watched");
  await field.fill("2024-01-02");
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await expect(button(p, "Undo")).toBeFocused();
  for (const index of [0, 1, 2]) {
    await p.reload();
    await openHistory(p);
    await expect(field).toHaveValue("2024-01-02");
    await removeSegment(index, "Save changes");
  }
  await field.fill("2024-02-29");
  await saveHistory(p).click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await p.reload();
  await button(p, "Watched (1)").click();
  await expect(p.locator("time")).toHaveAttribute("datetime", "2024-02-29");
  await button(p, "Import / export").click();
  const download = p.waitForEvent("download");
  await button(p, "↓ watched.csv").click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv).toContain("976893,Perfect Days,2023,2024-02-29");
  expect(csv).not.toContain("Friday");
  await button(p, "Close").click();
  await p.locator(".history-row").click();
  await field.fill("");
  await saveHistory(p).click();
  await expect(p.getByText("Date unknown")).toBeVisible();
});

test("a note-only retry keeps the other tab's updated watched date", async ({
  page: p,
  context,
}) => {
  await startHistory(p);
  await p.getByLabel("Private note").fill("Saturday");
  const q = await context.newPage();
  await q.goto("/");
  await openHistory(q);
  await dateInput(q).fill("2024-03-01");
  await saveHistory(q).click();
  await expect(dateInput(p)).toHaveValue("2024-03-01");
  await saveHistory(p).click();
  await expect(p.getByText(/List changed elsewhere/)).toBeVisible();
  await saveHistory(p).click();
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await p.reload();
  await openHistory(p);
  await expect(dateInput(p)).toHaveValue("2024-03-01");
  await expect(p.getByLabel("Private note")).toHaveValue("Saturday");
});

for (const keepMine of [true, false]) {
  test(
    "concurrent watched edits require a choice · " + (keepMine ? "draft" : "saved"),
    async ({ page: p, context }) => {
      await startHistory(p);
      const q = await context.newPage();
      await q.goto("/");
      await openHistory(q);
      const [first, other] = keepMine ? [p, q] : [q, p];
      await first.setViewportSize({ width: 320, height: 790 });
      await dateInput(first).fill("2024-02-01");
      await dateInput(other).fill("2024-03-01");
      await other.getByLabel("Private note").fill("New note");
      await saveHistory(other).click();
      const mine = button(first, "Keep my date 2024-02-01");
      const saved = button(first, "Use saved date 2024-03-01");
      await expect(mine).toBeVisible();
      await expect(saved).toBeVisible();
      await expect(saveHistory(first)).toBeDisabled();
      for (const choice of [mine, saved]) {
        const date = choice.locator("span");
        await expect(date).toHaveCSS("white-space", "nowrap");
        expect(await date.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      await (keepMine ? mine : saved).click();
      await saveHistory(first).click();
      await expect(first.getByText(/List changed elsewhere/)).toBeVisible();
      await saveHistory(first).click();
      await expect(first.getByRole("dialog")).toHaveCount(0);
      await first.reload();
      await openHistory(first);
      await expect(dateInput(first)).toHaveValue(keepMine ? "2024-02-01" : "2024-03-01");
      await expect(first.getByLabel("Private note")).toHaveValue("New note");
    },
  );
}

test("keyboard focus follows Undo and the restored queue row", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  for (const index of [0, 2, 5]) {
    const entry = p.locator("article .entry").nth(index);
    const id = await entry.getAttribute("id");
    await entry.press("Enter");
    await button(p, "Mark watched").press("Enter");
    await button(p, "Move to Watched").press("Enter");
    await expect(button(p, "Undo")).toBeFocused();
    await p.keyboard.press("Enter");
    await expect(p.locator("#" + id)).toBeFocused();
  }
});

test("CSV destination changes retain the selected file and recalculate dates", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 790 });
  await p.goto("/");
  await button(p, "Import / export").click();
  const picker = p.getByLabel("Choose CSV");
  await picker.setInputFiles({
    name: "watched.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("tmdbID,Name,Year,WatchedDate\n329865,Arrival,2016,2024-03-01"),
  });
  await expect(button(p, "Import 1 to queue")).toBeEnabled();
  await expect(p.locator(".matches")).not.toContainText("2024-03-01");
  for (const dest of ["Watched", "Watched", "Queue", "Watched"]) {
    await p.getByRole("dialog").getByRole("button", { name: dest, exact: true }).click();
    await expect(button(p, "Import 1 to " + dest.toLowerCase())).toBeEnabled();
    await expect(picker).toHaveValue(/watched\.csv$/);
    expect((await p.locator(".matches").innerText()).includes("2024-03-01")).toBe(
      dest === "Watched",
    );
  }
  await button(p, "Import 1 to watched").click();
  await expect(p.locator("time")).toHaveAttribute("datetime", "2024-03-01");
});

test("an accidental watch can be cancelled, and a movie can be unmarked after reload", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 680 });
  await p.goto("/");
  const movie = p.locator("article .entry").first();
  await movie.click();
  await p.getByLabel("Private note").fill("Still planning to watch");
  await button(p, "Mark watched").click();
  await expect(button(p, "Cancel")).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(p.getByLabel("Private note")).toHaveValue("Still planning to watch");
  await expect(button(p, "Watched (0)")).toHaveCount(1);
  await button(p, "Mark watched").click();
  await button(p, "Move to Watched").click();
  await expect(button(p, "Undo")).toBeVisible();
  await p.reload();
  await openHistory(p);
  await button(p, "Mark unwatched").scrollIntoViewIfNeeded();
  await expect(button(p, "Mark unwatched")).toBeInViewport({ ratio: 1 });
  await button(p, "Mark unwatched").click();
  await expect(movie).toBeFocused();
  await expect(p.getByText(/marked unwatched and returned/)).toBeVisible();
  await p.reload();
  await expect(button(p, "Watched (0)")).toBeVisible();
  await expect(movie).toContainText("Perfect Days");
  await movie.click();
  await expect(p.getByLabel("Private note")).toHaveValue("Still planning to watch");
});
