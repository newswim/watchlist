import { useLayoutEffect, useRef, type ReactNode } from "react";

export function Modal({
  children,
  close,
  title,
  busy,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    // Closing before React removes the dialog restores the native opener.
    return () => dialog.close();
  }, []);
  const progress = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (busy) progress.current?.focus();
    else if (document.activeElement === progress.current) {
      ref.current?.querySelector<HTMLElement>('[role="alert"] button')?.focus();
    }
  }, [busy]);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <span role="status" ref={progress} tabIndex={-1}>
          {busy ? "Saving…" : ""}
        </span>
        <button aria-label="Close" disabled={busy} onClick={close}>
          ×
        </button>
      </header>
      <fieldset disabled={busy}>{children}</fieldset>
    </dialog>
  );
}
