import { useState, useEffect } from "react";

export function persist(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // A restricted browser can still change the current view.
  }
}

export function ThemeToggle() {
  const root = document.documentElement;
  const [dark, setDark] = useState(root.dataset.theme === "dark");
  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      const root = document.documentElement;
      if (root.dataset.manual) return;
      root.dataset.theme = system.matches ? "dark" : "light";
      setDark(system.matches);
    };
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, []);
  return (
    <button
      className="theme"
      aria-label="Dark mode"
      aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => {
        const next = dark ? "light" : "dark";
        root.dataset.theme = next;
        root.dataset.manual = "true";
        setDark(!dark);
        persist("watchlist-theme", next);
      }}
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z" />
        )}
      </svg>
    </button>
  );
}

export function Logo() {
  return (
    <strong className="logo">
      <i aria-hidden="true" />
      Watchlist
    </strong>
  );
}
