import type { Metadata, Viewport } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/newsreader";
import "./globals.css";

const title = "Watchlist";
const description =
  "Rank movies and TV shows, find where to stream them, and remember what you watched.";
const preview = {
  url: "https://mywatchlist.cool/watchlist.png",
  width: 1200,
  height: 630,
  alt: "Watchlist — What to watch. Where to stream. A cinema marquee under a crescent moon.",
};

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: "website",
    url: "https://mywatchlist.cool/",
    title,
    description,
    images: [preview],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [preview],
  },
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
