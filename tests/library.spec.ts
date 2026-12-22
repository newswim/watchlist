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
  await expect(p.locator("article strong")).toHaveCount(5);
  await button(p, "Undo").click();
  await expect(p.locator("article strong").nth(1)).toHaveText("Severance");
  await p.locator("article strong").nth(1).click();
  await p.getByLabel("Watched on").fill("");
  await button(p, "Mark watched").click();
  await button(p, "Watched (1)").click();
  await expect(p.getByText("Date unknown")).toBeVisible();
  await p.reload();
  await button(p, "Watched (1)").click();
  await p.getByLabel("Search watched").fill("FINALE");
  await p.locator(".history-row").click();
  await expect(p.getByLabel("Private note")).toHaveValue("Friday finale");
  await expect(p.getByRole("link", { name: /Letterboxd/ })).toHaveCount(0);
  await p.getByLabel("Watched on").fill("2025-01-01");
  await button(p, "Save date & note").click();
  await expect(p.locator("time")).toHaveAttribute("datetime", "2025-01-01");
  await p.locator(".history-row").click();
  await button(p, "Return to queue").click();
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
  await p.getByText("Connect MDBList for scores").click();
  await p.getByLabel("MDBList API key").fill("test-fixture");
  await button(p, "Show scores").click();
  await expect(p.getByText(/limit reached/)).toBeVisible();
  await button(p, "Retry").click();
  await expect(p.getByRole("link", { name: /Letterboxd 4.1/ })).toBeVisible();
  await expect(p.getByRole("link", { name: /Rotten Tomatoes 97%/ })).toBeVisible();
  await expect(p.getByText("Data via MDBList")).toBeVisible();
  expect(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    "test-fixture",
  );
  await p.reload();
  await p.locator("article strong").first().click();
  await expect(p.getByText("Connect MDBList for scores")).toBeVisible();
  expect(calls).toBe(2);
});

test("release notes are available from both footers", async ({ page: p }) => {
  for (const url of ["/", "http://127.0.0.1:4330/"]) {
    await p.goto(url);
    await p
      .locator("footer")
      .getByRole("button", { name: /Changelog v1.1.0/ })
      .click();
    await expect(p.getByRole("dialog", { name: "Changelog" })).toContainText(
      "Your viewing history",
    );
    await p.keyboard.press("Escape");
    await expect(p.getByRole("dialog")).toHaveCount(0);
  }
});
