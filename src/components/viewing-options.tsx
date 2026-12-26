import { useState } from "react";
import { labels, type Availability } from "@/lib/model";

export function ViewingOptions({
  country,
  services,
  availability,
  series,
  collapse,
  refresh,
}: {
  country: string;
  services: number[];
  availability?: Availability | null;
  series: boolean;
  collapse: boolean;
  refresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const title = "Where to watch " + country;
  const options = (
    <>
      {!country
        ? "Set your country in Services."
        : availability === null
          ? "Unverified"
          : !availability
            ? "Checking…"
            : !availability.offers.length
              ? "No listings found"
              : Object.entries(labels).map(([mode, label]) => {
                  const group = availability.offers.filter((o) => o.mode === mode);
                  return (
                    group.length > 0 && (
                      <p key={mode}>
                        <b>{label}</b> ·{" "}
                        {group
                          .map(
                            (o) =>
                              o.name + (mode === "flatrate" && services.includes(o.id) ? " ✓" : ""),
                          )
                          .join(", ")}
                      </p>
                    )
                  );
                })}
      {country && (
        <>
          <p>
            <small>
              JustWatch ·{" "}
              {availability && "Checked " + new Date(availability.checked).toLocaleString() + " · "}
              Plans {series ? "and available seasons " : ""}can vary.
            </small>
          </p>
          {availability?.link && (
            <a href={availability.link} target="_blank" rel="noreferrer">
              Viewing guide ↗
            </a>
          )}
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await refresh();
              setBusy(false);
            }}
          >
            {busy ? "Checking…" : "Refresh listings"}
          </button>
        </>
      )}
    </>
  );
  return collapse ? (
    <details className="viewing-options">
      <summary>{title}</summary>
      {options}
    </details>
  ) : (
    <div className="viewing-options">
      <h3>{title}</h3>
      {options}
    </div>
  );
}
