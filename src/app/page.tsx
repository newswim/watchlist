import { connection } from "next/server";
import { readConfig } from "@/server/config";
import { WatchlistApp } from "@/components/watchlist-app";

export default async function Home() {
  await connection();
  const config = readConfig();
  return <WatchlistApp config={config ? { url: config.url, pk: config.pk } : null} />;
}
