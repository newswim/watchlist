import Image from "next/image";
import { useState } from "react";
import type { Title } from "@/lib/model";

export function Poster({ t }: { t: Title }) {
  const [bad, setBad] = useState(false);
  return t.poster && !bad ? (
    <Image
      width={70}
      height={102}
      className="poster"
      src={"https://image.tmdb.org/t/p/w185" + t.poster}
      alt=""
      onError={() => setBad(true)}
    />
  ) : (
    <span aria-hidden className={"poster art p" + (t.id % 6)}>
      <b style={{ fontSize: t.title.length > 13 ? 9 : 12 }}>{t.title}</b>
    </span>
  );
}

export function meta(t: Title) {
  return [t.type === "movie" ? "Movie" : "Series", t.year].filter(Boolean).join(" · ");
}
