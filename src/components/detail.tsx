import { Scores } from "./scores";
import { Metadata } from "./metadata";
import type { Editor } from "@/hooks/use-watchlist";
import { useRef, useState } from "react";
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
  onSaved,
  onRestore,
  token,
  connect,
}: Editor & {
  item: Item;
  token: string;
  connect: (key: string) => void;
  onSaved: (item: Item) => void;
  onWatched: (item: Item) => void;
  onRestore: () => void;
  availability?: Availability | null;
  country: string;
  services: number[];
  refresh: () => Promise<void>;
}) {
  const [noteDraft, setNote] = useState<string>();
  const note = noteDraft ?? item.note;
  const [sourceDraft, setSource] = useState<string>();
  const source = sourceDraft ?? item.source ?? "";
  const active = inQueue(item);
  const [today] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const field = useRef<HTMLInputElement>(null);
  const [incomplete, setIncomplete] = useState(false);
  // Untouched fields follow the latest snapshot, including a conflict response.
  const savedDate = active ? today : (item.watchedOn ?? "");
  const [draft, setDraft] = useState<{ original: string; value: string }>();
  const date = draft?.value ?? savedDate;
  const conflict = draft && draft.original !== savedDate && date !== savedDate;
  const future = date > today;
  const blocked = future || !!conflict;
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  async function saveWatched() {
    const input = field.current!;
    if (blocked) return;
    if (!input.validity.valid) {
      setIncomplete(true);
      input.focus();
      return;
    }
    const watchedOn = input.value || null;
    if (await save({ action: "watch", key: key(item), date: watchedOn, source, note })) {
      if (active) onWatched({ ...item, note, watchedOn });
      else onSaved({ ...item, source, note });
      close();
    }
  }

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
          <input
            ref={field}
            type="date"
            value={date}
            max={today}
            aria-invalid={incomplete || future}
            aria-describedby={incomplete || future ? "date-error" : undefined}
            onInput={(e) => setIncomplete(e.currentTarget.validity.badInput)}
            onChange={(e) => {
              const value = e.target.value;
              setDraft(
                value === savedDate && !e.target.validity.badInput
                  ? undefined
                  : { original: draft?.original ?? savedDate, value },
              );
            }}
          />
        </label>
        {active && (
          <button className="watch" disabled={blocked} onClick={saveWatched}>
            Mark watched
          </button>
        )}
        {(incomplete || future) && (
          <small role="alert" id="date-error">
            {future
              ? "Choose today or an earlier date."
              : "Complete the date or clear it entirely."}
          </small>
        )}
        {conflict && (
          <div className="date-conflict">
            <p role="alert">This date changed elsewhere. Choose which date to save.</p>
            <button
              onClick={() => {
                setDraft(undefined);
                setIncomplete(false);
              }}
            >
              Use saved date <span>{savedDate || "Date unknown"}</span>
            </button>
            <button
              disabled={incomplete || future}
              onClick={() => setDraft({ original: savedDate, value: date })}
            >
              Keep my date <span>{date || "Date unknown"}</span>
            </button>
          </div>
        )}
        {!active && (
          <button
            onClick={async () => {
              if (await save({ action: "restore", key: key(item), source, note })) {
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
        Recommended by (optional)
        <input
          value={source}
          maxLength={150}
          placeholder="Person, podcast or publication"
          onChange={(e) => setSource(e.target.value)}
        />
      </label>
      {source !== (item.source ?? "") && <small>Saved source · {item.source || "None"}</small>}
      <label>
        Private note
        <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
      </label>
      {item.note !== note && <small>Saved note · {item.note || "None"}</small>}
      <div className="actions">
        <button
          className="primary"
          disabled={!active && blocked}
          onClick={
            active
              ? async () => {
                  if (await save({ action: "edit", key: key(item), source, note })) {
                    onSaved({ ...item, source, note });
                    close();
                  }
                }
              : saveWatched
          }
        >
          Save changes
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
