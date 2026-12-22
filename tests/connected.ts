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
const otherId = "408bccc2-3d58-413a-8af4-aa97d03958a8";

auth.use((req, res, next) => {
  if (req.headers.authorization === "Bearer fixture") return next();
  if (req.headers.authorization === "Bearer outage") return res.sendStatus(503);
  if (req.headers.authorization !== "Bearer other")
    return res.status(401).json({ message: "Invalid JWT" });
  if (req.path === "/auth/v1/user") return res.json({ ...user, id: otherId });
  if (
    req.path === "/rest/v1/watchlists" &&
    req.query.owner === "eq." + otherId &&
    req.method === "GET"
  )
    return res.json([{ version: 42, document: { items: [], country: "FR", services: [] } }]);
  return res.sendStatus(403);
});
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
    if (q === "limited") return new Response(null, { status: 429 });
    if (q === "invalid") return Response.json({ results: "malformed" });
    if (q === "offline") return new Response(null, { status: 503 });
    return Response.json({
      results: [{ media_type: q === "Dark" ? "tv" : "movie", id: 42, title: q }],
    });
  }
  if (path.endsWith("/movie/42"))
    return Response.json({
      id: 42,
      title: "Arrival",
      release_date: "2016-11-10",
      vote_average: 7.85,
      vote_count: 100,
      release_dates: {
        results: [{ iso_3166_1: "US", release_dates: [{ type: 3, certification: "PG-13" }] }],
      },
    });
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
