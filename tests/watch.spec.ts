import { test, expect, type Page } from "@playwright/test";
const names = (p: Page) => p.locator("article strong");
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
for (const mobile of [true, false]) {
  test.describe(mobile ? "phone" : "desktop", () => {
    test.use({
      hasTouch: mobile,
      viewport: mobile ? { width: 375, height: 812 } : { width: 1280, height: 850 },
    });
    test("dark and compact preferences persist independently", async ({ page: p }) => {
      await p.emulateMedia({ colorScheme: "light" });
      await p.goto("/");
      const scheme = button(p, "Dark mode"),
        density = button(p, "Compact view");
      const row = p.locator("article").first();
      await expect(row).toBeVisible();
      const height = (await row.boundingBox())!.height;
      await p.emulateMedia({ colorScheme: "dark" });
      await expect(scheme).toHaveAttribute("aria-pressed", "true");
      await scheme.click();
      await expect(p.locator("html")).toHaveCSS("background-color", "rgb(250, 248, 242)");
      await scheme.click();
      await density.click();
      await expect(row.locator(".poster")).toHaveCount(0);
      expect((await row.boundingBox())!.height).toBeLessThan(height * 0.75);
      await p.emulateMedia({ colorScheme: "light" });
      await p.reload();
      await expect(p.locator("html")).toHaveCSS("background-color", "rgb(23, 25, 23)");
      await expect(density).toHaveAttribute("aria-pressed", "true");
      await row.locator(".entry").click();
      await expect(p.locator("dialog")).toHaveCSS("background-color", "rgb(23, 25, 23)");
      await expect(p.locator("textarea")).toHaveValue(/Sam/);
      await button(p, "Close").click();
      await density.click();
      await expect(row.locator(".poster")).toBeVisible();
      await expect(scheme).toHaveAttribute("aria-pressed", "true");
    });
    test("promote, move, filter and restore", async ({ page: p }) => {
      await p.goto("/");
      await expect(names(p)).toHaveCount(6);
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await p.getByLabel("Priority for Aftersun").selectOption("High");
      const up = button(p, "Move Aftersun up");
      if (mobile) await up.tap();
      else await up.press("Enter");
      await expect(names(p).nth(2)).toHaveText("Aftersun");
      await p.reload();
      await expect(names(p).nth(2)).toHaveText("Aftersun");
      await button(p, "Watch tonight").click();
      await expect(names(p)).toHaveText(["Perfect Days", "Severance", "Aftersun", "Paris, Texas"]);
      await expect(up).toBeDisabled();
      await button(p, "Show full list to reorder ↗").click();
      await expect(names(p).nth(3)).toHaveText("The Conversation");
    });
  });
}
test("search, recall, notes, duplicates, removal and preferences", async ({ page: p }) => {
  await p.goto("/");
  for (const t of ["Arrival", "Dark"]) {
    await p.getByText("＋ Add title").click();
    await p.getByLabel("Search catalog").fill(t);
    await p.locator(".result").first().click();
    await p.locator("textarea").fill("Friday");
    await button(p, "Save to watchlist").click();
    await expect(p.locator("dialog")).toHaveCount(0);
  }
  await p.reload();
  await p.getByLabel("Search saved").fill("friDAY");
  await expect(names(p)).toHaveText(["Arrival", "Dark"]);
  await p.getByText("＋ Add title").click();
  await p.getByLabel("Search catalog").fill("Arrival");
  await p.locator(".result").click();
  await p.getByLabel("Private note").fill("Other");
  await button(p, "Save note").click();
  await expect(names(p)).toHaveText(["Dark"]);
  await names(p).first().click();
  await button(p, "Remove").click();
  await button(p, "Confirm removal").click();
  await expect(names(p)).toHaveCount(0);
  await button(p, "Show all titles").click();
  await button(p, "US · Services").click();
  await p.getByLabel("Country").selectOption("GB");
  await expect(p.getByText(/clear subscriptions/)).toBeVisible();
  await p.getByLabel("Apple TV").uncheck();
  await button(p, "Save services (0)").click();
  await expect(button(p, "GB · Services")).toBeVisible();
  await p.reload();
  await button(p, "Watch tonight").click();
  await expect(p.getByText("No matching titles")).toBeVisible();
});
test("connected sessions, conflicting notes, outage, filters and sign-out", async ({
  browser,
  request,
}) => {
  const url = "http://127.0.0.1:4330";
  expect((await request.get(url + "/api/list")).status()).toBe(401);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const computer = await browser.newPage();
  async function login(p: Page) {
    await p.goto(url);
    await p.getByLabel("Email address").fill("test@example.org");
    await button(p, "Send sign-in email").click();
    await p.getByLabel(/Sign-in code/).fill("000000");
    await button(p, "Sign in").click();
    await expect(p.getByText(/invalid or expired/)).toBeVisible();
    await p.getByLabel(/Sign-in code/).fill("123456");
    await button(p, "Sign in").click();
    await expect(p.getByText("＋ Add title")).toBeEnabled();
  }
  await login(phone);
  await phone.getByText(/Set country/).click();
  const region = phone.getByLabel("Country");
  await region.selectOption("GB");
  await phone.waitForTimeout(100);
  await region.selectOption("US");
  await phone.getByLabel("Cine").check();
  await phone.waitForTimeout(700);
  await expect(phone.getByText("UK Only")).toHaveCount(0);
  await button(phone, "Save services (1)").click();
  for (const t of ["Dark", "Arrival"]) {
    await phone.getByText("＋ Add title").click();
    await phone.getByLabel("Search catalog").fill(t);
    await phone.locator(".result").click();
    await phone.locator("textarea").fill("movie night");
    await button(phone, "Save to watchlist").click();
    await expect(phone.locator("dialog")).toHaveCount(0);
  }
  await phone.getByLabel("Priority for Arrival").selectOption("High");
  await expect(names(phone)).toHaveText(["Arrival", "Dark"]);
  await login(computer);
  await expect(names(computer)).toHaveText(["Arrival", "Dark"]);
  await expect(computer.getByText("movie night")).toHaveCount(2);
  await button(computer, "Watch tonight").click();
  await expect(names(computer)).toHaveText(["Arrival"]);
  await expect(computer.getByText(/Incomplete coverage/)).toBeVisible();
  await expect(computer.getByText(/Included/)).toBeVisible();
  await names(computer).first().click();
  for (const m of ["Subscription", "Rent", "Buy", "Free", "Free with ads"])
    await expect(
      computer.locator("dialog b").filter({ hasText: new RegExp("^" + m + "$") }),
    ).toBeVisible();
  await computer.locator("textarea").fill("draft");
  await names(phone).first().click();
  await phone.locator("textarea").fill("phone edit");
  await button(phone, "Save note").click();
  await expect(phone.getByText("phone edit")).toBeVisible();
  await button(computer, "Save note").click();
  await expect(computer.getByText(/changed elsewhere/)).toBeVisible();
  await expect(computer.locator("textarea")).toHaveValue("draft");
  await button(computer, "Save note").click();
  await expect(computer.getByText("draft")).toBeVisible();
  await phone.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(phone.getByText("draft")).toBeVisible();
  await computer.reload();
  await computer.getByText("＋ Add title").click();
  await computer.getByLabel("Search catalog").fill("offline");
  await expect(computer.getByText(/Search unavailable/)).toBeVisible();
  await button(computer, "Close").click();
  await computer.getByLabel("Search saved").fill("movie night");
  await expect(names(computer)).toHaveText(["Dark"]);
  await computer.evaluate(() => history.pushState({}, "", "/#history"));
  await button(computer, "Sign out").click();
  await expect(computer.getByLabel("Email address")).toBeVisible();
  await computer.goBack();
  await expect(names(computer)).toHaveCount(0);
  await computer.close();
  await phone.close();
});

test("shows verification while sending and recovers after a rejected email request", async ({
  page,
}) => {
  let release!: () => void;
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/auth/v1/otp*", async (route) => {
    await waiting;
    await route.fulfill({
      status: 429,
      json: {
        code: "over_email_send_rate_limit",
        message: "Please wait before requesting another email.",
      },
      headers: { "access-control-allow-origin": "http://127.0.0.1:4330" },
    });
  });
  await page.goto("http://127.0.0.1:4330");
  await page.getByLabel("Email address").fill("test@example.org");
  const pendingRequest = page.waitForRequest(
    (request) => request.method() === "POST" && new URL(request.url()).pathname === "/auth/v1/otp",
  );
  await button(page, "Send sign-in email").click();
  try {
    expect(new URL((await pendingRequest).url()).searchParams.get("redirect_to")).toBe(
      "http://127.0.0.1:4330/",
    );
    await expect(page.getByRole("status")).toContainText("Sending");
    await expect(page.getByRole("textbox")).toBeFocused();
    await expect(button(page, "Sign in")).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByRole("main").getByRole("alert")).toContainText(/wait/i);
  await expect(page.getByLabel("Email address")).toHaveValue("test@example.org");
  await expect(button(page, "Send sign-in email")).toBeEnabled();
});

test("a clicked email link returns a session to the browser that opened it", async ({ page }) => {
  const callback = new URL("http://127.0.0.1:4330/");
  callback.hash = new URLSearchParams({
    access_token: "fixture",
    refresh_token: "refresh",
    expires_in: "3600",
    token_type: "bearer",
    type: "magiclink",
  }).toString();
  await page.goto(callback.href);
  await expect(page.getByText("＋ Add title")).toBeEnabled();
  expect(new URL(page.url()).hash).toBe("");
  await page.reload();
  await expect(page.getByText("＋ Add title")).toBeEnabled();
});
