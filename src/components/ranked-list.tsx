import { streaming, type Sort } from "@/lib/queue";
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
  provider: number;
  sort: Sort;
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
  provider,
  sort,
  filtered,
  show,
  save,
}: Props) {
  const custom = sort === "My priorities";
  const groups = custom
    ? tiers.map((tier) => ({
        label: tier + " priority",
        tier,
        group: visible.filter((i) => i.tier === tier),
      }))
    : [{ label: sort, tier: undefined, group: visible }];
  return (
    <>
      {groups.map(({ label, tier, group }) => {
        return (
          group.length > 0 && (
            <section key={label} data-tier={tier}>
              <h3>
                {label} <span>{group.length}</span>
              </h3>
              {group.map((item, position) => {
                const id = key(item),
                  availability = get(id),
                  choices =
                    availability && provider
                      ? {
                          ...availability,
                          offers: availability.offers.filter(
                            (o) => o.id === provider && streaming(o),
                          ),
                        }
                      : availability,
                  match = eligible(choices ?? undefined, services),
                  offer = match || choices?.offers[0];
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
                        {sort === "Date added" && (
                          <small>
                            {item.addedAt != null
                              ? "Added " + new Date(item.addedAt).toLocaleDateString()
                              : "Date added unknown"}
                          </small>
                        )}
                        {!compact && item.source && <small>From {item.source}</small>}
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
                        value={item.tier}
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
                      {custom &&
                        ([-1, 1] as const).map((by) => (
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
