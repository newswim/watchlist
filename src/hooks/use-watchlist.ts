import { useState, useEffect, useRef, useCallback } from "react";
import { change, type Command, type Snapshot } from "@/lib/model";
import type { API } from "@/lib/api";

export type Save = (cmd: Command) => Promise<boolean>;

export type Editor = { save: Save; close: () => void };

export function useWatchlist(api: API) {
  const [state, put] = useState<Snapshot>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  // Keep the confirmed snapshot intact for rollback and newer cross-device updates.
  const [order, previewOrder] = useState<Snapshot>();
  useEffect(() => {
    if (!order) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [order]);
  const [view, setView] = useState("");
  const writing = useRef(false);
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
  const save: Save = async (command) => {
    if (!state || writing.current) return false;
    if (view && editVersion.current !== state.version) {
      editVersion.current = state.version;
      warn("List changed elsewhere. Review the new list and retry.");
      return false;
    }
    writing.current = true;
    wait(true);
    warn("");
    try {
      if (command.action === "place" || command.action === "move" || command.action === "tier") {
        previewOrder({ version: state.version, document: change(state.document, command) });
      }
      const r = await api.save(state.version, command);
      receive(r.state);
      editVersion.current = r.state.version;
      if (r.conflict) warn("List changed elsewhere. Review the new list and retry.");
      return !r.conflict;
    } catch {
      warn("Could not save. Check your connection and try the action again.");
      return false;
    } finally {
      previewOrder(undefined);
      writing.current = false;
      wait(false);
    }
  };
  const close = () => {
    if (!writing.current) {
      show("");
      warn("");
    }
  };
  return {
    state: order && order.version === state?.version ? order : state,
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
