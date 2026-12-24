import { useState, useEffect, useRef, useCallback } from "react";
import { change, inQueue, key, type Command, type Snapshot } from "@/lib/model";
import type { API } from "@/lib/api";

export type Save = (cmd: Command) => Promise<boolean>;

export type Editor = { save: Save; close: () => void };

type Arrow = Extract<Command, { action: "move" }>;

type Order = Snapshot & { moving?: string };

// Only the final destination of repeated steps needs another write.
function placement(order: Order, id: string): Extract<Command, { action: "place" }> {
  const items = order.document.items;
  const index = items.findIndex((item) => key(item) === id);
  const { tier } = items[index];
  const next = items.slice(index + 1).find((item) => inQueue(item) && item.tier === tier);
  return { action: "place", key: id, tier, before: next ? key(next) : null };
}

export function useWatchlist(api: API) {
  const [state, put] = useState<Snapshot>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  // Keep the confirmed snapshot intact for rollback and newer cross-device updates.
  const [order, previewOrder] = useState<Order>();
  const arrows = useRef<Order | null>(null);
  const currentOrder = order && order.version === state?.version ? order : undefined;
  useEffect(() => {
    if (!order) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [order]);
  const [view, setView] = useState("");
  const writing = useRef<Promise<boolean> | null>(null);
  const editVersion = useRef(0);

  function show(target: string) {
    editVersion.current = state?.version ?? 0;
    setView(target);
  }

  function receive(s: Snapshot) {
    put((old) => (old && old.version > s.version ? old : s));
  }

  const load = useCallback(() => {
    api
      .get<Snapshot>("list")
      .then(receive)
      .catch((e) => warn(e.message));
  }, [api]);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    window.addEventListener("storage", load);
    window.addEventListener("pageshow", load);
    return () => {
      window.removeEventListener("focus", load);
      window.removeEventListener("storage", load);
      window.removeEventListener("pageshow", load);
    };
  }, [load]);

  function repeat(command: Arrow) {
    const batch = arrows.current;
    if (!batch || currentOrder?.moving !== command.key || !writing.current)
      return Promise.resolve(false);
    arrows.current = { ...batch, document: change(batch.document, command) };
    previewOrder(arrows.current);
    return writing.current;
  }

  async function persist(state: Snapshot, command: Command) {
    wait(true);
    warn("");
    try {
      if (command.action === "place" || command.action === "move" || command.action === "tier") {
        const desired = {
          version: state.version,
          document: change(state.document, command),
          moving: command.action === "move" ? command.key : undefined,
        };
        previewOrder(desired);
        if (command.action === "move") arrows.current = desired;
      }
      let version = state.version;
      let next = command;
      while (true) {
        const submitted = arrows.current;
        const r = await api.save(version, next);
        receive(r.state);
        editVersion.current = r.state.version;
        if (r.conflict) {
          warn("List changed elsewhere. Review the new list and retry.");
          return false;
        }
        const batch = arrows.current;
        if (!batch || batch === submitted || command.action !== "move") break;
        const destination = placement(batch, command.key);
        if (change(r.state.document, destination) === r.state.document) break;
        version = r.state.version;
        arrows.current = { ...batch, version };
        previewOrder(arrows.current);
        next = destination;
      }
      return true;
    } catch {
      warn("Could not save. Check your connection and try the action again.");
      return false;
    } finally {
      arrows.current = null;
      previewOrder(undefined);
      writing.current = null;
      wait(false);
    }
  }

  const save: Save = async (command) => {
    if (!state) return false;
    if (writing.current) return command.action === "move" ? repeat(command) : false;
    if (view && editVersion.current !== state.version) {
      editVersion.current = state.version;
      warn("List changed elsewhere. Review the new list and retry.");
      return false;
    }
    writing.current = persist(state, command);
    return writing.current;
  };

  const close = () => {
    if (!writing.current) {
      show("");
      warn("");
    }
  };
  return {
    state: currentOrder ?? state,
    moving: currentOrder?.moving,
    error,
    busy,
    view,
    show,
    save,
    close,
    load,
    warn,
  };
}
