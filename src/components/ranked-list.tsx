import { Metadata } from "./metadata";
import { eligible, tiers, labels, key, type Item, type Availability } from "@/lib/model";
import type { Save } from "@/hooks/use-watchlist";
import { Poster } from "./title";
import { Select } from "./select";

type Props = {
  visible: Item[];
  get: (id: string) => Availability | null | undefined;
  services: number[];
  country: string;
  compact: boolean;
  busy: boolean;
  filtered: boolean;
  show: (id: string) => void;
  save: Save;
};

export function RankedList({
  visible,
  get,
  services,
  country,
  compact,
  busy,
  filtered,
  show,
  save,
}: Props) {
  return (
    <>
      {tiers.map((tier) => {
        const group = visible.filter((item) => item.tier === tier);
        return (
          group.length > 0 && (
            <section key={tier} data-tier={tier}>
              <h3>
                {tier} priority <span>{group.length}</span>
              </h3>
              {group.map((item, position) => {
                const id = key(item),
                  availability = get(id),
                  match = eligible(availability ?? undefined, services),
                  offer = match || availability?.offers[0];
                return (
                  <article key={id}>
                    <span className="rank">{String(position + 1).padStart(2, "0")}</span>
                    <button id={"entry-" + id} className="entry" onClick={() => show(id)}>
                      {!compact && <Poster t={item} />}
                      <span>
                        <em>
                          <Metadata title={item} />
                        </em>
                        <strong>{item.title}</strong>
                        {!compact && item.note && <small>{item.note}</small>}
                      </span>
                    </button>
                    <button
                      className={"offer " + (match ? "yes" : "")}
                      onClick={() => show(country ? id : "services")}
                    >
                      {!country ? (
                        "Set country"
                      ) : availability === null ? (
                        "Unverified"
                      ) : !availability ? (
                        "Checking…"
                      ) : offer ? (
                        <>
                          {offer.name}
                          <small>
                            {match && offer.mode === "flatrate" ? "Included" : labels[offer.mode]}
                            {availability.offers.length > 1
                              ? " · +" + (availability.offers.length - 1)
                              : ""}
                          </small>
                        </>
                      ) : (
                        "No listings found"
                      )}
                    </button>
                    <div className="controls">
                      <Select
                        disabled={busy}
                        value={tier}
                        aria-label={"Priority for " + item.title}
                        onChange={(e) =>
                          save({
                            action: "tier",
                            key: id,
                            tier: e.target.value as Item["tier"],
                          })
                        }
                      >
                        {tiers.map((tier) => (
                          <option key={tier}>{tier}</option>
                        ))}
                      </Select>
                      {([-1, 1] as const).map((by) => (
                        <button
                          key={by}
                          aria-label={"Move " + item.title + (by < 0 ? " up" : " down")}
                          disabled={busy || filtered || !group[position + by]}
                          onClick={() => save({ action: "move", key: id, by })}
                        >
                          {by < 0 ? "↑" : "↓"}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          )
        );
      })}
    </>
  );
}
