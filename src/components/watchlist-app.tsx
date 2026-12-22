"use client";
import { useState, useEffect } from "react";
import { connect, type API, type ClientConfig } from "@/lib/api";
import { Shelf } from "./shelf";
import { Login } from "./login";

export function WatchlistApp({ config }: { config: ClientConfig }) {
  const [api, setApi] = useState<API>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    connect(config)
      .then((value) => {
        if (active) setApi(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [config]);
  if (failed) return <main role="alert">Could not load Watchlist. Reload to retry.</main>;
  return api ? <Session api={api} /> : <main role="status">Loading watchlist…</main>;
}
function Session({ api }: { api: API }) {
  const [user, setUser] = useState<string | null | undefined>(api.client ? undefined : "preview");
  useEffect(() => {
    const sub = api.client?.auth.onAuthStateChange((_, session) =>
      setUser(session?.user.id ?? null),
    );
    const hide = () => {
      if (api.client) setUser(undefined);
    };
    const restore = () => {
      if (api.client)
        void api.client.auth
          .getSession()
          .then(({ data }) => setUser(data.session?.user.id ?? null));
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      sub?.data.subscription.unsubscribe();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, [api]);
  return user === undefined ? null : user ? <Shelf key={user} api={api} /> : <Login api={api} />;
}
