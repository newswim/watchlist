import { useRef, useLayoutEffect, type PointerEvent as ReactPointer } from "react";
import { key, tiers, type Item, type Command } from "@/lib/model";

type Placement = Extract<Command, { action: "place" }>;

function destination(x: number, y: number, source: string) {
  const element = document.elementFromPoint(x, y);
  const section = element?.closest<HTMLElement>("section[data-tier]");
  if (!section) return;
  const rect = section.getBoundingClientRect();
  const row = document
    .elementFromPoint(rect.left + rect.width / 2, y)
    ?.closest<HTMLElement>("[data-item]");
  const bounds = row?.getBoundingClientRect();
  const after = bounds && y >= bounds.top + bounds.height / 2;
  const anchor = row
    ? after
      ? row.nextElementSibling
      : row
    : section.querySelector("[data-item]");
  const marker = anchor ?? section.lastElementChild!;
  const command: Placement = {
    action: "place",
    key: source,
    tier: section.dataset.tier as Item["tier"],
    before: anchor?.getAttribute("data-item") ?? null,
  };
  return { marker, edge: anchor ? "before" : "after", command };
}

export function usePlacement(
  enabled: boolean,
  version: number,
  items: Item[],
  commit: (c: Placement) => void,
) {
  const cancel = useRef<(() => void) | null>(null);
  useLayoutEffect(() => () => cancel.current?.(), [enabled, version]);

  return (e: ReactPointer<HTMLElement>, item: Item) => {
    if (!enabled || cancel.current || e.button !== 0 || !e.isPrimary) return;
    const handle = e.currentTarget;
    const source = handle.closest("article")!;
    const root = handle.closest("main")!;
    const id = key(item);
    const { pointerId, clientX: startX, clientY: startY } = e;
    handle.setPointerCapture(pointerId);
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let x = startX,
      y = startY,
      frame = 0;
    let marker: Element | undefined;
    const badge = document.createElement("div");
    badge.className = "drag-badge";
    badge.ariaHidden = "true";
    // The next title identifies the original slot even when other tiers interleave.
    const next = items.slice(items.indexOf(item) + 1).find((i) => i.tier === item.tier);
    const original = next ? key(next) : null;
    const destinations = new Map<string, string>();
    for (const tier of tiers) {
      const peers = items.filter((i) => i.tier === tier && key(i) !== id);
      peers.forEach((i, n) => destinations.set(key(i), tier + " · " + (n + 1)));
      destinations.set(tier, tier + " · " + (peers.length + 1));
    }

    function unchanged(command: Placement) {
      return command.tier === item.tier && (command.before === id || command.before === original);
    }

    function paint() {
      const target = destination(x, y, id);
      if (marker !== target?.marker) marker?.removeAttribute("data-drop");
      marker = target?.marker;
      if (target) target.marker.setAttribute("data-drop", target.edge);
      const command = target?.command;
      const label = !command
        ? "Release to cancel"
        : unchanged(command)
          ? "Same position"
          : destinations.get(command.before ?? command.tier);
      const text = label + " — " + item.title;
      if (badge.textContent !== text) badge.textContent = text;
      badge.style.top = y < 96 ? "auto" : "12px";
      badge.style.bottom = y < 96 ? "12px" : "auto";
    }

    function scroll() {
      const speed = Math.max(
        -20,
        Math.min(20, (y < 64 ? y - 64 : Math.max(0, y - innerHeight + 64)) * 0.4),
      );
      if (speed && x >= 0 && x < innerWidth && y >= 0 && y < innerHeight) {
        window.scrollBy(0, speed);
      }
      frame = requestAnimationFrame(scroll);
    }

    function move(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) {
        if (Math.hypot(x - startX, y - startY) < 6) return;
        const top = source.getBoundingClientRect().top;
        root.classList.add("placing");
        source.classList.add("moving");
        document.body.append(badge);
        window.scrollBy(0, source.getBoundingClientRect().top - top);
        window.addEventListener("scroll", paint, options);
        window.addEventListener("resize", paint, options);
        frame = requestAnimationFrame(scroll);
      }
      paint();
    }

    function stop() {
      listeners.abort();
      cancelAnimationFrame(frame);
      marker?.removeAttribute("data-drop");
      badge.remove();
      root.classList.remove("placing");
      source.classList.remove("moving");
      cancel.current = null;
    }

    function drop(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      const command = frame && destination(event.clientX, event.clientY, id)?.command;
      stop();
      if (command && !unchanged(command)) commit(command);
    }

    cancel.current = stop;
    handle.addEventListener("pointermove", move, options);
    handle.addEventListener("pointerup", drop, options);
    handle.addEventListener("lostpointercapture", stop, options);
    handle.addEventListener("pointercancel", stop, options);
    window.addEventListener("blur", stop, options);
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") stop();
      },
      options,
    );
  };
}
