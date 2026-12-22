import { Scores } from "./scores";
import { Metadata } from "./metadata";
import type { Editor } from "@/hooks/use-watchlist";
import { useState } from "react";
import { inQueue, key, labels, type Item, type Availability } from "@/lib/model";

export function Detail({
  item,
  availability,
  country,
  services,
  save,
  close,
  refresh,
  onWatched,
  onRestore,
  token,
  connect,
}: Editor & {
  item: Item;
  token: string;
  connect: (key: string) => void;
  onWatched: (item: Item) => void;
  onRestore: () => void;
  availability?: Availability | null;
  country: string;
  services: number[];
  refresh: () => Promise<void>;
}) {
  const [note, setNote] = useState(item.note);
  const active = inQueue(item);
  const [today] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [date, setDate] = useState(active ? today : item.watchedOn || "");
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <small>
        <Metadata title={item} />
      </small>
      <Scores title={item} token={token} connect={connect} />
      <p>{item.overview}</p>
      <div className="watch-actions">
        <label>
          Watched on (optional)
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        {active && (
          <button
            className="watch"
            disabled={date > today}
            onClick={async () => {
              if (await save({ action: "watch", key: key(item), date: date || null, note })) {
                onWatched({ ...item, note, watchedOn: date || null });
                close();
              }
            }}
          >
            Mark watched
          </button>
        )}
        {date > today && <small role="alert">Choose today or an earlier date.</small>}
        {!active && (
          <button
            onClick={async () => {
              if (await save({ action: "restore", key: key(item), note })) {
                onRestore();
                close();
              }
            }}
          >
            Return to queue
          </button>
        )}
      </div>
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
          disabled={!active && date > today}
          onClick={async () => {
            if (
              await save(
                active
                  ? { action: "edit", key: key(item), note }
                  : { action: "watch", key: key(item), date: date || null, note },
              )
            )
              close();
          }}
        >
          {active ? "Save note" : "Save date & note"}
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
