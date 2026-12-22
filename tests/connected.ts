// Stand-in upstream services for the connected browser test. Only loopback requests leave this process.
import express from "express";

const auth = express();
const user = {
  id: "7ce7a76e-e238-4736-a436-184772aeac15",
  email: "test@example.org",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
};
auth.use(express.json(), (_, res, next) => {
  res.set({
    "Access-Control-Allow-Origin": "http://127.0.0.1:4330",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS,PATCH",
  });
  next();
});
auth.options(/.*/, (_, res) => res.sendStatus(204));
auth.post("/auth/v1/otp", (_, res) => res.json({}));
auth.post("/auth/v1/verify", (req, res) => {
  if (req.body.token !== "123456")
    return res.status(403).json({ code: "otp_expired", message: "Expired" });
  res.json({
    access_token: "fixture",
    refresh_token: "refresh",
    token_type: "bearer",
    expires_in: 3600,
    user,
  });
});
auth.post("/auth/v1/logout", (_, res) => res.sendStatus(204));
auth.use((req, res, next) =>
  req.headers.authorization === "Bearer fixture" ? next() : res.sendStatus(401),
);
auth.get("/auth/v1/user", (_, res) => res.json(user));
let row: { version: number } | undefined;
auth.get("/rest/v1/watchlists", (_, res) => res.json(row ? [row] : []));
auth.post("/rest/v1/watchlists", (req, res) => {
  row = req.body;
  res.json([row]);
});
auth.patch("/rest/v1/watchlists", (req, res) => {
  if (req.query.version !== "eq." + row?.version) return res.json([]);
  row = req.body;
  res.json([row]);
});
auth.listen(4331, "127.0.0.1");
const network = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const u = new URL(input instanceof Request ? input.url : input);
  if (u.origin === "http://127.0.0.1:4331") return network(input, init);
  if (u.hostname !== "api.themoviedb.org") throw Error("Unexpected network request");
  const path = u.pathname;
  const provider = { provider_id: 22, provider_name: "Cine" };
  if (path.endsWith("/regions"))
    return Response.json({
      results: [
        { iso_3166_1: "US", english_name: "United States" },
        { iso_3166_1: "GB", english_name: "United Kingdom" },
      ],
    });
  if (path.includes("/watch/providers/") && !path.endsWith("/providers")) {
    if (u.searchParams.get("watch_region") === "GB") await new Promise((r) => setTimeout(r, 600));
    return Response.json({
      results: [
        u.searchParams.get("watch_region") === "GB"
          ? { provider_id: 9, provider_name: "UK Only" }
          : provider,
      ],
    });
  }
  if (path.includes("search")) {
    const q = u.searchParams.get("query");
    if (q === "offline") return new Response(null, { status: 503 });
    return Response.json({
      results: [{ media_type: q === "Dark" ? "tv" : "movie", id: 42, title: q }],
    });
  }
  if (path.includes("/tv/")) return new Response(null, { status: 503 });
  return Response.json({
    results: {
      US: {
        flatrate: [provider],
        buy: [provider],
        rent: [provider],
        ads: [provider],
        free: [provider],
        link: "https://www.themoviedb.org/movie/42/watch",
      },
    },
  });
};
