import { DetailPoster } from "./detail-poster";
import { Modal } from "./modal";
import { Scores } from "./scores";
import { Metadata } from "./metadata";
import type { Editor } from "@/hooks/use-watchlist";
import { useRef, useState } from "react";
import { inQueue, key, labels, type Item, type Availability } from "@/lib/model";

function goTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "center" });
}

export function Detail({
  item,
  saving,
  renderAlert,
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
  saving: boolean;
  renderAlert: (shortcut?: React.ReactNode) => React.ReactNode;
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
  const [attempt, setAttempt] = useState<"mark" | "save" | "restore" | "remove">();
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

  const [confirmWatch, setConfirmWatch] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const dateEdited = incomplete || date !== savedDate;
  const dirty = note !== item.note || source !== (item.source ?? "") || dateEdited;

  const saveLabel = active && dateEdited ? "Save note and source" : "Save changes";
  const dateTarget = { label: "Watched on", id: "detail-field" };
  const markTarget =
    blocked || incomplete ? dateTarget : { label: "Mark watched", id: "detail-mark" };
  const actions = {
    mark: active ? markTarget : dateTarget,
    save:
      !active && (blocked || incomplete)
        ? dateTarget
        : { label: saveLabel, id: "detail-saveButton" },
    restore: active ? dateTarget : { label: "Mark unwatched", id: "detail-restore" },
    remove: { label: "Confirm removal", id: "detail-removal" },
  };
  const target = attempt && actions[attempt];

  function dismiss() {
    if (dirty) setConfirmDiscard(true);
    else close();
  }

  async function saveWatched(confirmed = false) {
    const input = field.current!;
    if (blocked) return;
    if (!input.validity.valid) {
      setIncomplete(true);
      input.focus();
      return;
    }
    if (active && !confirmed) {
      setConfirmWatch(true);
      return;
    }
    setAttempt(active ? "mark" : "save");
    const watchedOn = input.value || null;
    if (await save({ action: "watch", key: key(item), date: watchedOn, source, note })) {
      if (active) onWatched({ ...item, note, watchedOn });
      else onSaved({ ...item, source, note });
      close();
    }
  }

  return (
    <>
      <Modal title={item.title} busy={saving} close={dismiss} dismissOnBackdrop>
        {renderAlert(
          target && (
            <button className="jump" aria-controls={target.id} onClick={() => goTo(target.id)}>
              Go to {target.label}
            </button>
          ),
        )}
        <div className="detail-summary">
          {item.poster && <DetailPoster title={item.title} path={item.poster} />}
          <div className="detail-info">
            <small>
              <Metadata title={item} chips />
            </small>
            <Scores title={item} token={token} connect={connect} />
          </div>
          {item.overview && <p className="synopsis">{item.overview}</p>}
        </div>
        <div className="viewing-options">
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
                                  o.name +
                                  (mode === "flatrate" && services.includes(o.id) ? " ✓" : ""),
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
                  {availability &&
                    "Checked " + new Date(availability.checked).toLocaleString() + " · "}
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
        </div>
        <div className="watch-actions">
          <label>
            Watched on (optional)
            <input
              ref={field}
              id="detail-field"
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
          {active ? (
            <button
              id="detail-mark"
              className="watch"
              disabled={blocked}
              onClick={() => saveWatched()}
            >
              Mark watched
            </button>
          ) : (
            <button
              id="detail-restore"
              onClick={async () => {
                setAttempt("restore");
                if (await save({ action: "restore", key: key(item), source, note })) {
                  onRestore();
                  close();
                }
              }}
            >
              Mark unwatched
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
        </div>
        <label>
          Recommended by (optional)
          <input
            value={source}
            maxLength={150}
            placeholder="Name or source"
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        {source !== (item.source ?? "") && <small>Saved source · {item.source || "None"}</small>}
        <label>
          Private note
          <textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
        </label>
        {item.note !== note && <small>Saved note · {item.note || "None"}</small>}
        {active && dateEdited && (
          <div className="date-guidance">
            <small id="date-scope">
              Saving the note and source keeps this title in your queue without the date.
            </small>
            <button
              className="jump"
              aria-controls={markTarget.id}
              onClick={() => goTo(markTarget.id)}
            >
              Go to {markTarget.label}
            </button>
          </div>
        )}
        <div className="actions">
          <button
            id="detail-saveButton"
            aria-describedby={active && dateEdited ? "date-scope" : undefined}
            className="primary"
            disabled={!active && blocked}
            onClick={
              active
                ? async () => {
                    setAttempt("save");
                    if (await save({ action: "edit", key: key(item), source, note })) {
                      onSaved({ ...item, source, note });
                      close();
                    }
                  }
                : () => saveWatched()
            }
          >
            {saveLabel}
          </button>
          <button
            id="detail-removal"
            onClick={async () => {
              if (!remove) return setRemove(true);
              setAttempt("remove");
              if (await save({ action: "remove", key: key(item) })) close();
            }}
          >
            {remove ? "Confirm removal" : "Remove"}
          </button>
        </div>
      </Modal>
      {confirmWatch && active && (
        <Modal title="Mark as watched?" busy={saving} close={() => setConfirmWatch(false)}>
          <p>
            Move <strong>{item.title}</strong> from your queue to Watched
            {date ? " on " + new Date(date + "T00:00:00").toLocaleDateString() : " without a date"}?
          </p>
          <div className="actions">
            <button data-initial-focus onClick={() => setConfirmWatch(false)}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={(event) => {
                event.currentTarget.closest("dialog")?.close();
                setConfirmWatch(false);
                void saveWatched(true);
              }}
            >
              Move to Watched
            </button>
          </div>
        </Modal>
      )}
      {confirmDiscard && (
        <Modal title="Discard changes?" busy={false} close={() => setConfirmDiscard(false)}>
          <p>
            Your changes to <strong>{item.title}</strong> haven’t been saved.
          </p>
          <div className="actions">
            <button className="primary" data-initial-focus onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </button>
            <button
              onClick={(event) => {
                // Unwind the top dialog first so the detail dialog can restore its opener.
                event.currentTarget.closest("dialog")?.close();
                close();
              }}
            >
              Discard
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
