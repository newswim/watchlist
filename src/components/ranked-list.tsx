import { useLayoutEffect, useState } from "react";
import { usePlacement } from "@/hooks/use-placement";
import { streaming, type Sort } from "@/lib/queue";
import { Recommendation } from "./recommendation";
import { Metadata } from "./metadata";
import {
  eligible,
  tiers,
  labels,
  key,
  type Command,
  type Item,
  type Availability,
} from "@/lib/model";
import type { Save } from "@/hooks/use-watchlist";
import { Poster } from "./title";
import { Select } from "./select";

type Props = {
  moving?: string;
  version: number;
  blocked: boolean;
  visible: Item[];
  query: string;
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
  moving,
  version,
  blocked,
  visible,
  query,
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
  const manual = custom && !filtered;
  const [result, setResult] = useState<{
    id: string;
    focus?: string;
    state: "saving" | "saved" | "failed";
  }>();
  const pending = result?.state === "saving";
  const moved = result?.state === "saved" && visible.find((i) => key(i) === result.id);
  const peers = moved ? visible.filter((i) => i.tier === moved.tier) : [];
  const notice = pending
    ? "Saving order…"
    : moved
      ? moved.title +
        ", " +
        moved.tier +
        " priority" +
        (manual ? ", position " + (peers.indexOf(moved) + 1) + " of " + peers.length : "")
      : "";

  async function reorder(
    command: Extract<Command, { action: "tier" | "move" | "place" }>,
    focus?: string,
  ) {
    const target = { id: command.key, focus };
    setResult({ ...target, state: "saving" });
    const saved = await save(command);
    setResult({ ...target, state: saved ? "saved" : "failed" });
  }

  const start = usePlacement(manual && !busy && !blocked, version, visible, reorder);
  useLayoutEffect(() => {
    if (!result || document.querySelector("dialog[open]")) return;
    if (result.state === "failed") {
      document.querySelector<HTMLElement>("main > [role=alert] button")?.focus();
      return;
    }
    // Pointer moves need no focus transfer. A delayed save must also respect newer focus.
    if (!result.focus || document.activeElement !== document.body) return;
    const entry = document.getElementById("entry-" + result.id);
    const control = entry
      ?.closest("article")
      ?.querySelector<HTMLElement>(".controls " + result.focus + ":enabled");
    if (control) control.focus();
    else if (result.state === "saved" || result.focus !== "select") entry?.focus();
  }, [result]);
  const groups = custom
    ? tiers.map((tier) => ({
        label: tier + " priority",
        tier,
        group: visible.filter((i) => i.tier === tier),
      }))
    : [{ label: sort, tier: undefined, group: visible }];
  return (
    <>
      <div className={pending ? "order-saving" : "order-status"} role="status">
        {notice}
      </div>
      {groups.map(({ label, tier, group }) => {
        return (
          (group.length > 0 || (manual && visible.length > 0)) && (
            <section
              key={label}
              className={!group.length ? "empty-tier" : undefined}
              data-tier={tier}
            >
              <h3>
                {label} <span>{group.length}</span>
              </h3>
              {!group.length && <div className="drop-empty">Drop here for {tier} priority</div>}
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
                  <article key={id} data-item={id}>
                    <span className="rank">
                      {String(position + 1).padStart(2, "0")}
                      {manual && (
                        <span
                          className="grip"
                          aria-hidden="true"
                          title={"Drag to reorder " + item.title}
                          onPointerDown={(event) => start(event, item)}
                        >
                          <svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor">
                            {[3, 9, 15].map((y) => (
                              <g key={y}>
                                <circle cx="5" cy={y} r="1.8" />
                                <circle cx="11" cy={y} r="1.8" />
                              </g>
                            ))}
                          </svg>
                        </span>
                      )}
                    </span>
                    <button
                      id={"entry-" + id}
                      className={country ? "entry with-listing" : "entry"}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && event.repeat) event.preventDefault();
                      }}
                      onClick={() => show(id)}
                    >
                      <span className="entry-main">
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
                          <Recommendation item={item} query={query} compact={compact} />
                        </span>
                      </span>
                      {country && (
                        <span className={"offer " + (match ? "yes" : "")}>
                          {availability === null ? (
                            "Unverified"
                          ) : !availability ? (
                            "Checking…"
                          ) : offer ? (
                            <>
                              {offer.name}
                              <small>
                                {match && offer.mode === "flatrate"
                                  ? "Included"
                                  : labels[offer.mode]}
                                {availability.offers.length > 1
                                  ? " · +" + (availability.offers.length - 1)
                                  : ""}
                              </small>
                            </>
                          ) : (
                            "No listings found"
                          )}
                        </span>
                      )}
                    </button>
                    {!country && (
                      <button className="offer" onClick={() => show("services")}>
                        Set country
                      </button>
                    )}
                    <div className="controls">
                      <Select
                        disabled={busy}
                        value={item.tier}
                        aria-label={"Priority for " + item.title}
                        onChange={(e) =>
                          reorder(
                            {
                              action: "tier",
                              key: id,
                              tier: e.target.value as Item["tier"],
                            },
                            "select",
                          )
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
                            disabled={(busy && moving !== id) || filtered || !group[position + by]}
                            onClick={(event) =>
                              reorder(
                                { action: "move", key: id, by },
                                event.detail === 0
                                  ? by === 1
                                    ? "button:last-child"
                                    : "button:first-of-type"
                                  : undefined,
                              )
                            }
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
