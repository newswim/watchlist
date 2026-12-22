import type { Editor } from "@/hooks/use-watchlist";
import { useState } from "react";
import { key, labels, type Item, type Availability } from "@/lib/model";
import { meta } from "./title";

export function Detail({
  item,
  availability,
  country,
  services,
  save,
  close,
  refresh,
}: Editor & {
  item: Item;
  availability?: Availability | null;
  country: string;
  services: number[];
  refresh: () => Promise<void>;
}) {
  const [note, setNote] = useState(item.note);
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <small>{meta(item)}</small>
      <p>{item.overview}</p>
      <h3>Where to watch {country}</h3>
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
              Plans {item.type === "tv" ? "and available seasons " : ""}can vary.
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
      <label>
        Private note
        <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
      </label>
      {item.note !== note && <small>Saved note · {item.note || "None"}</small>}
      <div className="actions">
        <button
          className="primary"
          onClick={async () => {
            if (await save({ action: "edit", key: key(item), note })) close();
          }}
        >
          Save note
        </button>
        <button
          onClick={async () => {
            if (!remove) setRemove(true);
            else if (await save({ action: "remove", key: key(item) })) close();
          }}
        >
          {remove ? "Confirm removal" : "Remove"}
        </button>
      </div>
    </>
  );
}
