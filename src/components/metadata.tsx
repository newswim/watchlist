import { createContext, useContext, useEffect, useState, useRef } from "react";
import type { Details } from "@/lib/catalog";
import { key, type Title } from "@/lib/model";
import type { API } from "@/lib/api";
import { meta } from "./title";

export const MetadataContext = createContext<{
  api: API;
  country: string;
  queue?: Record<string, Details | null>;
} | null>(null);

export function Metadata({ title, chips = false }: { title: Title; chips?: boolean }) {
  const context = useContext(MetadataContext)!;
  const id = key(title) + (context.country ? "-" + context.country : "");
  const [result, set] = useState<{ id: string; value: Details }>();
  const ref = useRef<HTMLSpanElement>(null);
  const api = context.api;
  useEffect(() => {
    let stale = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        void api
          .details(id)
          .then((value) => {
            if (!stale) set({ id, value });
          })
          .catch(() => {});
      },
      { rootMargin: "120px" },
    );
    observer.observe(ref.current!);
    return () => {
      stale = true;
      observer.disconnect();
    };
  }, [api, id]);
  const info = context.queue?.[key(title)] ?? (result?.id === id ? result.value : undefined);
  return (
    <span ref={ref} className="metadata">
      {meta(title)}
      {info?.classification && (
        <>
          {" "}
          ·{" "}
          <span className="classification" title={context.country + " age rating"}>
            {info.classification}
          </span>
        </>
      )}
      {info?.score != null && (
        <>
          {" "}
          <span className="audience">
            <span aria-hidden="true">· </span>TMDB {info.score.toFixed(1)}/10
          </span>
        </>
      )}
      {info?.runtime && (
        <span className="duration">
          {" "}
          <span aria-hidden="true">· </span>
          {info.runtime} min
          {info.latestEpisode ? " · latest episode" : title.type === "tv" ? " / ep" : ""}
        </span>
      )}
      {!!info?.genres?.length &&
        (chips ? (
          <span className="genre-chips">
            {info.genres.map((genre) => (
              <span key={genre}>{genre}</span>
            ))}
          </span>
        ) : (
          <span className="genres"> · {info.genres.join(", ")}</span>
        ))}
    </span>
  );
}
