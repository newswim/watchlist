"use client";
import { useState, useEffect } from "react";
import { connect, type API, type ClientConfig } from "@/lib/api";
import { Logo } from "./appearance";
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
  const user = useSessionUser(api);
  if (failed) return <main role="alert">Could not load Watchlist. Reload to retry.</main>;
  if (!api || user === undefined)
    return (
      <main className="opening" role="status" aria-label="Opening Watchlist">
        <Logo />
      </main>
    );
  return user ? <Shelf key={user} api={api} /> : <Login api={api} />;
}

function useSessionUser(api: API | undefined) {
  const [user, setUser] = useState<string | null>();
  const auth = api?.client?.auth;
  useEffect(() => {
    if (!auth) return;
    const { data } = auth.onAuthStateChange((_, session) => setUser(session?.user.id ?? null));
    // Hide private lists in the back/forward cache without resetting a signed-out form.
    const hide = () => setUser((current) => (current === null ? null : undefined));
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted)
        void auth.getSession().then(({ data }) => setUser(data.session?.user.id ?? null));
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, [auth]);
  return api?.client === null ? "preview" : user;
}
