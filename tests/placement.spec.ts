import { test, expect, type Page } from "@playwright/test";

const row = (p: Page, title: string) =>
  p.locator("article").filter({ has: p.getByText(title, { exact: true }) });

const high = (p: Page) => p.locator('[data-tier="High"] article strong');

async function start(p: Page, title: string) {
  const handle = row(p, title).locator(".grip");
  await handle.scrollIntoViewIfNeeded();
  await handle.hover();
  await p.mouse.down();
  const box = (await handle.boundingBox())!;
  await p.mouse.move(box.x + 32, box.y + 22);
  await expect(p.locator(".drag-badge")).toBeVisible();
}

async function over(p: Page, title: string, after = false) {
  const target = row(p, title);
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await p.mouse.move(box.x + 90, box.y + box.height * (after ? 0.75 : 0.25));
}

async function drag(p: Page, title: string, to: string, after = false) {
  await start(p, title);
  await over(p, to, after);
  await p.mouse.up();
}

test("place across tiers, append and move to first with one write each", async ({ page: p }) => {
  await p.setViewportSize({ width: 1280, height: 1100 });
  await p.goto("/");
  await drag(p, "Aftersun", "Severance");
  await expect(high(p)).toHaveText(["Perfect Days", "Aftersun", "Severance", "The Conversation"]);
  await expect(p.locator(".order-status")).toHaveText("Aftersun, High priority, position 2 of 4");
  await expect(p.getByLabel("Priority for Aftersun")).not.toBeFocused();
  await drag(p, "Perfect Days", "The Conversation", true);
  await expect(high(p).last()).toHaveText("Perfect Days");
  await expect(p.locator(".order-status")).toContainText("position 4 of 4");
  await drag(p, "Perfect Days", "Aftersun");
  await expect(high(p).first()).toHaveText("Perfect Days");
  await expect(p.locator(".order-status")).toContainText("position 1 of 4");
  await p.reload();
  await expect(high(p)).toHaveText(["Perfect Days", "Aftersun", "Severance", "The Conversation"]);
  expect(await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version)).toBe(3);
});

test("empty tier accepts drops, keyboard follows the title", async ({ page: p }) => {
  await p.goto("/");
  await p.getByLabel("Priority for Paris, Texas").selectOption("Medium");
  await expect(p.locator(".order-status")).toContainText("Paris, Texas, Medium");
  await expect(p.getByLabel("Priority for Paris, Texas")).toBeFocused();
  await start(p, "The Bear");
  const target = p.locator("[data-tier=Low] .drop-empty");
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await p.mouse.move(box.x + 30, box.y + 20);
  await expect(target).toHaveAttribute("data-drop", "after");
  await p.mouse.up();
  await expect(p.getByLabel("Priority for The Bear")).toHaveValue("Low");
  await expect(p.locator(".order-status")).toContainText("The Bear, Low");
  await p.getByRole("button", { name: "Move Perfect Days down" }).press("Enter");
  await expect(p.locator(".order-status")).toContainText("position 2 of 3");
  await expect(p.getByRole("button", { name: "Move Perfect Days down" })).toBeFocused();
  await p.keyboard.press("Enter");
  await expect(row(p, "Perfect Days").locator(".entry")).toBeFocused();
  await expect(p.locator(".order-status")).toContainText("position 3 of 3");
});

test("Escape, outside, same slot and alternate views cannot reorder", async ({ page: p }) => {
  await p.goto("/");
  await start(p, "Perfect Days");
  await over(p, "Severance", true);
  await p.keyboard.press("Escape");
  await p.mouse.up();
  await start(p, "Perfect Days");
  await p.mouse.move(1, 200);
  await p.mouse.up();
  await drag(p, "Perfect Days", "Severance");
  await expect(p.locator("dialog,.drag-badge,[data-drop]")).toHaveCount(0);
  expect(await p.evaluate(() => localStorage.getItem("watchlist-preview-v1"))).toBeNull();
  await p.getByRole("button", { name: "Watch tonight" }).click();
  await expect(p.locator(".grip")).toHaveCount(0);
  await p.getByRole("button", { name: "All", exact: true }).click();
  await p.getByLabel("Search saved").fill("Perfect");
  await expect(p.locator(".grip")).toHaveCount(0);
  await p.getByLabel("Search saved").fill("");
  await p.getByLabel("Sort by").selectOption("Runtime");
  await expect(p.locator(".grip")).toHaveCount(0);
  await p.getByText("Show full list to reorder", { exact: false }).click();
  await expect(p.locator(".grip")).toHaveCount(6);
});

for (const compact of [true, false]) {
  test(
    "200 titles scroll, cancel and reorder with touch, compact " + compact,
    async ({ browser, browserName, baseURL }) => {
      test.skip(browserName !== "chromium", "Chromium touch protocol");
      const p = await browser.newPage({
        baseURL,
        hasTouch: true,
        viewport: { width: 375, height: 812 },
      });
      try {
        await p.addInitScript((dense) => {
          localStorage.setItem("watchlist-density", dense ? "compact" : "comfortable");
          localStorage.setItem(
            "watchlist-preview-v1",
            JSON.stringify({
              version: 1,
              document: {
                country: "",
                services: [],
                items: Array.from({ length: 200 }, (_, i) => ({
                  title: "Film " + i,
                  id: 1000 + i,
                  type: "movie",
                  poster: null,
                  year: "2020",
                  note: "",
                  overview: "",
                  tier: "High",
                })),
              },
            }),
          );
        }, compact);
        await p.goto("/");
        const c = await p.context().newCDPSession(p);
        const touch = (
          type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
          x?: number,
          y?: number,
        ) =>
          c.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x === undefined ? [] : [{ x, y: y! }],
          });
        const handle = p.locator(".grip").first();
        await handle.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const box = (await handle.boundingBox())!;
        const before = await p.evaluate(() => scrollY);
        await touch("touchStart", box.x + 22, box.y + 22);
        await touch("touchMove", 180, 805);
        await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(before + 300);
        await touch("touchCancel");
        await expect(p.locator(".drag-badge")).toHaveCount(0);
        expect(
          await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version),
        ).toBe(1);
        await handle.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const next = (await p.locator("article").nth(1).boundingBox())!;
        await touch("touchStart", box.x + 22, box.y + 22);
        await touch("touchMove", 150, next.y + next.height * 0.75);
        await touch("touchEnd");
        await expect(high(p).first()).toHaveText("Film 1");
        await expect(p.locator(".order-status")).toContainText("Film 0, High");
        await expect(p.getByLabel("Priority for Film 0")).not.toBeFocused();
        const offset = await p.evaluate(() => scrollY);
        await touch("touchStart", 140, 590);
        await touch("touchMove", 140, 440);
        await touch("touchEnd");
        await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(offset);
        await expect(p.locator(".drag-badge,dialog")).toHaveCount(0);
        expect(
          await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version),
        ).toBe(2);
      } finally {
        await p.close();
      }
    },
  );
}
test("a slow drop, outage and conflict require a new move against the latest order", async ({
  page: p,
}) => {
  const items = ["First", "Second"].map((title, i) => ({
    title,
    id: i + 1,
    type: "movie",
    year: "2020",
    note: "",
    tier: "High",
    overview: "",
    poster: null,
  }));
  const state = { version: 1, document: { items, services: [], country: "" } };
  let writes = 0;
  let release!: () => void;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await p.route("**/api/list", async (route) => {
    if (route.request().method() !== "POST") return route.fulfill({ json: state });
    const { version, command } = route.request().postDataJSON();
    expect(version).toBe(state.version);
    expect(command).toEqual({ action: "place", key: "movie-2", tier: "High", before: "movie-1" });
    writes++;
    if (writes === 1) {
      await hold;
      return route.fulfill({ status: 503 });
    }
    state.version++;
    if (writes === 2) {
      items[0].note = "Another device";
      return route.fulfill({ status: 409, json: state });
    }
    items.reverse();
    return route.fulfill({ json: state });
  });
  await p.goto("http://127.0.0.1:4330/");
  await p.getByLabel("Email address").fill("test@example.org");
  await p.getByText("Send sign-in email").click();
  await p.getByLabel("Sign-in code").fill("123456");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await drag(p, "Second", "First");
  try {
    await expect(p.locator(".order-saving")).toBeVisible();
    await expect(high(p)).toHaveText(["Second", "First"]);
    expect(items.map((item) => item.title)).toEqual(["First", "Second"]);
    expect(
      await p.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true }))),
    ).toBe(false);
    await expect(p.getByLabel("Priority for First")).toBeDisabled();
    await p.locator(".grip").first().dragTo(p.locator(".grip").last());
    await expect(p.locator(".drag-badge")).toHaveCount(0);
    expect(writes).toBe(1);
  } finally {
    release();
  }
  await expect(p.locator("main > [role=alert]")).toContainText("Could not save");
  expect(
    await p.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true }))),
  ).toBe(true);
  await expect(high(p)).toHaveText(["First", "Second"]);
  await drag(p, "Second", "First");
  await expect(p.locator("main > [role=alert]")).toContainText("changed elsewhere");
  await expect(p.getByText("Another device")).toBeVisible();
  await expect(high(p)).toHaveText(["First", "Second"]);
  await drag(p, "Second", "First");
  await expect(high(p)).toHaveText(["Second", "First"]);
  await expect(p.locator(".order-status")).toContainText("position 1");
  await p.reload();
  await expect(high(p)).toHaveText(["Second", "First"]);
  await expect(p.getByText("Another device")).toBeVisible();
  expect(writes).toBe(3);
});

async function holdWrite(p: Page) {
  await p.evaluate(
    () =>
      new Promise<void>((resolve) => {
        void navigator.locks.request(
          "watchlist-preview-v1",
          () =>
            new Promise<void>((unlock) => {
              window.addEventListener("release-write", () => unlock(), { once: true });
              resolve();
            }),
        );
      }),
  );
}

test("pending arrows and priority changes preview immediately and confirm once", async ({
  page: p,
}) => {
  await p.goto("/");
  for (const action of ["arrow", "tier"]) {
    await holdWrite(p);
    try {
      if (action === "arrow")
        await p.getByRole("button", { name: "Move Perfect Days down" }).click();
      else await p.getByLabel("Priority for Perfect Days").selectOption("Low");
      await expect(p.locator(".order-saving")).toBeVisible();
      if (action === "arrow") {
        await expect(high(p).nth(1)).toHaveText("Perfect Days");
        await p.getByLabel("Search saved").focus();
      } else
        await expect(p.locator("[data-tier=Low] article strong").last()).toHaveText("Perfect Days");
    } finally {
      await p.evaluate(() => window.dispatchEvent(new Event("release-write")));
    }
    await expect(p.locator(".order-status")).toContainText("position 2");
    if (action === "arrow") await expect(p.getByLabel("Search saved")).toBeFocused();
  }
  await p.reload();
  await expect(p.getByLabel("Priority for Perfect Days")).toHaveValue("Low");
  expect(await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version)).toBe(2);
});

test("phone densities align grips and leave the title clear of controls", async ({ page: p }) => {
  const title = "The Extraordinary Journey of an Extremely Long Film Title Across the World";
  await p.addInitScript(
    (title) =>
      localStorage.setItem(
        "watchlist-preview-v1",
        JSON.stringify({
          version: 1,
          document: {
            country: "",
            services: [],
            items: [
              {
                title,
                id: 51,
                type: "movie",
                poster: null,
                year: "2020",
                note: "",
                overview: "",
                tier: "Medium",
              },
            ],
          },
        }),
      ),
    title,
  );
  await p.goto("/");
  await p.locator(".grip").waitFor();
  await p.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 640]) {
    await p.setViewportSize({ width, height: 850 });
    await p.evaluate(
      (zoom) => (document.documentElement.style.zoom = String(zoom)),
      width === 640 ? 2 : 1,
    );
    const grip = p.locator(".grip");
    const before = (await grip.boundingBox())!;
    const toggle = p.getByRole("button", { name: "Compact view" });
    await toggle.click();
    const after = (await grip.boundingBox())!;
    expect(after.x).toBeCloseTo(before.x, 0);
    expect(after.width).toBeGreaterThanOrEqual(44);
    const text = p.locator("article strong");
    const box = (await text.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(after.x + after.width);
    expect(box.y + box.height).toBeLessThanOrEqual((await p.locator(".controls").boundingBox())!.y);
    expect(
      await text.evaluate((el) => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)),
    ).toBeLessThan(5.1);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await toggle.click();
  }
});

for (const outcome of ["success", "reverse", "conflict"] as const) {
  test("rapid keyboard moves during one pending write · " + outcome, async ({ page: p }) => {
    await p.goto("/");
    await p.getByLabel("Priority for Aftersun").selectOption("High");
    await expect(p.locator(".order-status")).toContainText("Aftersun, High");
    const down = p.getByRole("button", { name: "Move Perfect Days down" });
    await down.focus();
    await holdWrite(p);
    try {
      await p.keyboard.press("Enter");
      await expect(down).toBeFocused();
      await expect(high(p).nth(1)).toHaveText("Perfect Days");
      await expect(p.getByRole("button", { name: "Move Severance down" })).toBeDisabled();
      await p.keyboard.press("Space");
      await expect(down).toBeFocused();
      await expect(high(p).nth(2)).toHaveText("Perfect Days");
      if (outcome === "reverse") {
        await p.getByRole("button", { name: "Move Perfect Days up" }).press("Enter");
        await expect(high(p).nth(1)).toHaveText("Perfect Days");
      } else {
        await p.keyboard.press("Enter");
        await expect(high(p).last()).toHaveText("Perfect Days");
        await expect(row(p, "Perfect Days").locator(".entry")).toBeFocused();
      }
      await expect(p.locator(".order-saving")).toBeVisible();
      expect(await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version)).toBe(
        1,
      );
      if (outcome === "conflict")
        await p.evaluate(() => {
          const state = JSON.parse(localStorage["watchlist-preview-v1"]);
          state.version++;
          state.document.items[0].note = "Updated on phone";
          localStorage["watchlist-preview-v1"] = JSON.stringify(state);
        });
    } finally {
      await p.evaluate(() => window.dispatchEvent(new Event("release-write")));
    }
    if (outcome === "conflict") {
      await expect(p.locator("main > [role=alert]")).toContainText("changed elsewhere");
      await expect(p.getByText("Updated on phone")).toBeVisible();
    } else {
      await expect(p.locator(".order-status")).toContainText(
        outcome === "success" ? "position 4" : "position 2",
      );
    }
    await p.reload();
    await expect(high(p).nth(outcome === "success" ? 3 : outcome === "reverse" ? 1 : 0)).toHaveText(
      "Perfect Days",
    );
    expect(await p.evaluate(() => JSON.parse(localStorage["watchlist-preview-v1"]).version)).toBe(
      outcome === "success" ? 3 : 2,
    );
  });
}
