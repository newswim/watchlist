import { ViewingOptions } from "./viewing-options";
import { ViewingPicker, ViewingReview } from "./viewing-review";
import { DetailPoster } from "./detail-poster";
import { Modal } from "./modal";
import { Scores } from "./scores";
import { Metadata } from "./metadata";
import type { Editor } from "@/hooks/use-watchlist";
import { useRef, useState } from "react";
import {
  inQueue,
  key,
  viewingLog,
  matchingViewing,
  updateViewing,
  type Feedback,
  type Command,
  type Item,
  type Availability,
} from "@/lib/model";

function goTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "center" });
}

export function Detail({
  historyQuery,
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
  historyQuery: string;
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
  const log = viewingLog(item);
  const [selected, setSelected] = useState<string | undefined>(
    () => matchingViewing(item, historyQuery)?.id,
  );
  const current = log.find((v) => v.id === selected);
  const [newId] = useState(() => crypto.randomUUID());
  const [startedActive] = useState(active);
  const adding = !active && !selected && !startedActive;
  const missing = startedActive !== active || (!!selected && !current);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const original: Feedback = {
    stars: current?.stars ?? null,
    reflection: current?.reflection ?? "",
  };
  const [feedback, setFeedback] = useState<{ original: Feedback; value: Feedback }>();
  const review = feedback?.value ?? original;
  const changedReview =
    review.stars !== original.stars || review.reflection !== original.reflection;
  const reviewConflict =
    changedReview &&
    feedback &&
    (feedback.original.stars !== original.stars ||
      feedback.original.reflection !== original.reflection);
  const editor = (
    <ViewingReview
      value={review}
      update={(value) => setFeedback({ original: feedback?.original ?? original, value })}
    />
  );
  const [today] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const [attempt, setAttempt] = useState<"mark" | "save" | "restore" | "remove">();
  const field = useRef<HTMLInputElement>(null);
  const [incomplete, setIncomplete] = useState(false);
  // Untouched fields follow the latest snapshot, including a conflict response.
  const savedDate = current ? (current.date ?? "") : today;
  const [draft, setDraft] = useState<{ original: string; value: string }>();
  const date = draft?.value ?? savedDate;
  const conflict = draft && draft.original !== savedDate && date !== savedDate;
  const future = date > today;
  const blocked = future || !!conflict || !!reviewConflict || missing;
  const [remove, setRemove] = useState(false);

  const [confirmWatch, setConfirmWatch] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<"title" | "viewing">();
  const dateEdited = incomplete || date !== savedDate;
  const dirty =
    note !== item.note || source !== (item.source ?? "") || dateEdited || changedReview || adding;

  const saveLabel = adding
    ? "Save viewing"
    : active && dateEdited
      ? "Save note and source"
      : "Save changes";
  const dateTarget = { label: "Watched on", id: "detail-field" };
  const markTarget =
    blocked || incomplete ? dateTarget : { label: "Mark watched", id: "detail-mark" };
  const actions = {
    mark: active ? markTarget : dateTarget,
    save:
      !active && (blocked || incomplete)
        ? dateTarget
        : { label: saveLabel, id: "detail-saveButton" },
    restore: active
      ? dateTarget
      : { label: log.length > 1 ? "Remove viewing" : "Mark unwatched", id: "detail-restore" },
    remove: { label: "Confirm removal", id: "detail-removal" },
  };
  const target = attempt && actions[attempt];

  function chooseViewing(id?: string) {
    setSelected(id);
    setDraft(undefined);
    setFeedback(undefined);
    setIncomplete(false);
    setAttempt(undefined);
    setRemove(false);
    field.current?.focus();
  }

  async function restore() {
    if (!current) return;
    setAttempt("restore");
    const command: Command = {
      action: "restore",
      key: key(item),
      source,
      note,
      viewingId: current.id,
    };
    if (await save(command)) {
      if (log.length === 1) onRestore();
      else onSaved(updateViewing(item, command));
      close();
    }
  }

  function dismiss() {
    if (dirty) setConfirmDiscard("title");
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
    const command: Command = {
      action: "watch",
      key: key(item),
      date: watchedOn,
      source,
      note,
      review: { ...review, id: current?.id ?? newId },
      append: adding,
    };
    if (await save(command)) {
      const updated = updateViewing(item, command);
      if (active) onWatched(updated);
      else onSaved(updated);
      close();
    }
  }

  return (
    <>
      <Modal title={item.title} busy={saving} close={dismiss} titleDetail>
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
        <ViewingOptions
          country={country}
          services={services}
          availability={availability}
          series={item.type === "tv"}
          collapse={!active}
          refresh={refresh}
        />
        {missing && (
          <p role="alert">
            Viewing history changed elsewhere. Close and reopen the title to see the current
            history.
          </p>
        )}
        {!active && !missing && (
          <ViewingPicker
            log={log}
            selected={selected}
            locked={dateEdited || changedReview}
            choose={(id) => {
              if (adding && (changedReview || dateEdited)) setConfirmDiscard("viewing");
              else chooseViewing(id);
            }}
          />
        )}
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
          ) : current ? (
            <button
              id="detail-restore"
              disabled={dateEdited || changedReview}
              onClick={() => {
                if (log.length > 1 || current.stars || current.reflection) setConfirmDelete(true);
                else void restore();
              }}
            >
              {log.length > 1 ? "Remove viewing" : "Mark unwatched"}
            </button>
          ) : null}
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
        {!active && !missing && editor}
        {reviewConflict && (
          <div className="review-conflict">
            <p role="alert">
              This viewing changed elsewhere. Saved rating: {original.stars ?? "None"}. Saved note:{" "}
              {original.reflection || "None"}
            </p>
            <button onClick={() => setFeedback(undefined)}>Use saved review</button>
            <button onClick={() => setFeedback({ original, value: review })}>Keep my review</button>
          </div>
        )}
        {!active && <h3>Title notes</h3>}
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
        {active && changedReview && (
          <div className="date-guidance">
            <small>Finish marking watched to save your review.</small>
            <button onClick={() => setFeedback(undefined)}>Discard review</button>
          </div>
        )}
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
        {remove && !active && (
          <p role="alert">
            Removing this title also deletes all of its viewings, ratings and notes.
          </p>
        )}
        <div className={active ? "actions" : "viewing-actions"}>
          <div className={!active && dirty ? "pending-save" : undefined}>
            <button
              id="detail-saveButton"
              aria-describedby={active && dateEdited ? "date-scope" : undefined}
              className="primary"
              disabled={missing || (!active && blocked) || (active && changedReview)}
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
          </div>
          <button
            id="detail-removal"
            onClick={async () => {
              if (!remove) return setRemove(true);
              setAttempt("remove");
              if (await save({ action: "remove", key: key(item) })) close();
            }}
          >
            {remove ? "Confirm removal" : active ? "Remove" : "Remove title"}
          </button>
        </div>
      </Modal>
      {confirmWatch && active && (
        <Modal title="Mark as watched?" busy={saving} close={() => setConfirmWatch(false)}>
          <p>
            Move <strong>{item.title}</strong> from your queue to Watched
            {date ? " on " + new Date(date + "T00:00:00").toLocaleDateString() : " without a date"}?
          </p>
          {editor}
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
      {confirmDelete && current && (
        <Modal title="Remove this viewing?" busy={saving} close={() => setConfirmDelete(false)}>
          <p>
            Remove the viewing of <strong>{item.title}</strong>{" "}
            {current.date ? "on " + current.date : "without a date"} and its rating and post-watch
            note?{" "}
            {log.length === 1
              ? "The title will return to your queue."
              : "Other viewings will stay in Watched."}
          </p>
          <div className="actions">
            <button data-initial-focus onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
            <button
              onClick={() => {
                setConfirmDelete(false);
                void restore();
              }}
            >
              Confirm removal
            </button>
          </div>
        </Modal>
      )}
      {confirmDiscard && (
        <Modal title="Discard changes?" busy={false} close={() => setConfirmDiscard(undefined)}>
          <p>
            {confirmDiscard === "viewing" ? (
              "Discard the new rating, date and post-watch note?"
            ) : (
              <>
                Your changes to <strong>{item.title}</strong> haven’t been saved.
              </>
            )}
          </p>
          <div className="actions">
            <button
              className="primary"
              data-initial-focus
              onClick={() => setConfirmDiscard(undefined)}
            >
              Keep editing
            </button>
            <button
              onClick={(event) => {
                // Unwind the top dialog first so the detail dialog can restore its opener.
                event.currentTarget.closest("dialog")?.close();
                if (confirmDiscard === "viewing") {
                  setConfirmDiscard(undefined);
                  chooseViewing(log[0]?.id);
                } else close();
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
