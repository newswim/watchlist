import { useState, useEffect, useRef, useCallback } from "react";
import type { Command, Snapshot } from "@/lib/model";
import type { API } from "@/lib/api";

export type Save = (cmd: Command) => Promise<boolean>;

export type Editor = { save: Save; close: () => void };

export function useWatchlist(api: API) {
  const [state, put] = useState<Snapshot>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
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
      const r = await api.save(state.version, command);
      receive(r.state);
      editVersion.current = r.state.version;
      if (r.conflict) warn("List changed elsewhere. Review the new list and retry.");
      return !r.conflict;
    } catch {
      warn("Could not save. Check your connection and try the action again.");
      return false;
    } finally {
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
  return { state, error, busy, view, show, save, close, load, warn };
}
