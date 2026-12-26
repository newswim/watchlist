import { expect, test } from "@playwright/test";

test("link previews work without JavaScript or sign-in", async ({ request }) => {
  const response = await request.get("/", { headers: { "User-Agent": "Twitterbot/1.0" } });
  expect(response.ok()).toBe(true);
  const head = (await response.text()).split("</head>")[0];
  const url = "https://mywatchlist.cool/watchlist.png";
  expect(head).toContain('property="og:image" content="' + url + '"');
  expect(head).toContain('name="twitter:image" content="' + url + '"');
  expect(head).toContain('name="twitter:card" content="summary_large_image"');
  const image = await request.get(new URL(url).pathname);
  expect(image.headers()["content-type"]).toBe("image/png");
  const png = await image.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});
