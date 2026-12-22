import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "./globals.css";

export const metadata: Metadata = {
  title: "Watchlist",
  description: "Your personal movie and TV queue.",
};

export const viewport: Viewport = { colorScheme: "light dark" };

const initializeTheme = `(()=>{
      // Apply the saved scheme before the first paint.
      const systemTheme = matchMedia("(prefers-color-scheme: dark)");
      let preference;
      try {
        preference = localStorage.getItem("watchlist-theme");
      } catch {}
      if (preference === "light" || preference === "dark") {
        document.documentElement.dataset.manual = "true";
        document.documentElement.dataset.theme = preference;
      } else {
        document.documentElement.dataset.theme = systemTheme.matches
          ? "dark"
          : "light";
      }
    })()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initializeTheme }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
