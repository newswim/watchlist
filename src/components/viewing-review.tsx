import type { Feedback, Viewing } from "@/lib/model";
import { Select } from "./select";

export function ViewingPicker({
  log,
  selected,
  choose,
  locked,
}: {
  log: Viewing[];
  selected: string | undefined;
  choose: (id?: string) => void;
  locked: boolean;
}) {
  return (
    <div className="viewing-picker">
      {log.length > 1 && selected ? (
        <label>
          Viewing
          <Select value={selected} disabled={locked} onChange={(e) => choose(e.target.value)}>
            {log.map((v, i) => (
              <option key={v.id} value={v.id}>
                #{log.length - i} · {v.date || "Date unknown"}
              </option>
            ))}
          </Select>
        </label>
      ) : (
        <h3>{selected ? "Your viewing" : "New viewing"}</h3>
      )}
      <button
        type="button"
        disabled={!!selected && locked}
        onClick={() => choose(selected ? undefined : log[0].id)}
      >
        {selected ? "＋ Log another viewing" : "Cancel new viewing"}
      </button>
      {locked && selected && <small>Save your changes before switching viewings.</small>}
    </div>
  );
}

export function ViewingReview({
  value,
  update,
}: {
  value: Feedback;
  update: (review: Feedback) => void;
}) {
  return (
    <div className="viewing-review">
      <div className="rating-header">
        <span>My rating</span>
        {value.stars && (
          <button type="button" onClick={() => update({ ...value, stars: null })}>
            Clear rating
          </button>
        )}
      </div>
      <div className="star-options" role="radiogroup" aria-label="My rating">
        {[1, 2, 3, 4, 5].map((stars) => (
          <label key={stars} className={stars <= (value.stars ?? 0) ? "lit" : undefined}>
            <input
              type="radio"
              name="personal-rating"
              aria-label={stars + (stars === 1 ? " star" : " stars")}
              checked={stars === value.stars}
              onChange={() => update({ ...value, stars })}
            />
            <span aria-hidden="true">{stars <= (value.stars ?? 0) ? "★" : "☆"}</span>
          </label>
        ))}
      </div>
      <label>
        Post-watch note
        <textarea
          rows={2}
          maxLength={2000}
          value={value.reflection}
          placeholder="What stayed with you?"
          onChange={(e) => update({ ...value, reflection: e.target.value })}
        />
      </label>
    </div>
  );
}
