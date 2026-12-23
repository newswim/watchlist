import { useLayoutEffect, useRef, type ReactNode } from "react";

function onBackdrop(event: React.MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return x < left || x >= right || y < top || y >= bottom;
}

export function Modal({
  children,
  close,
  title,
  busy,
  dismissOnBackdrop = false,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
  busy: boolean;
  dismissOnBackdrop?: boolean;
}) {
  const startedOutside = useRef(false);
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    const header = dialog.querySelector("header")!;
    // Tall titles should scroll with the content instead of covering focused fields.
    const observer = new ResizeObserver(() => {
      header.classList.toggle(
        "tall",
        header.offsetHeight > Math.min(140, dialog.clientHeight * 0.28),
      );
    });
    if (dismissOnBackdrop) {
      observer.observe(header);
      observer.observe(dialog);
    }
    // Closing before React removes the dialog restores the native opener.
    return () => {
      observer.disconnect();
      dialog.close();
    };
  }, [dismissOnBackdrop]);
  const progress = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (busy) progress.current?.focus();
    else if (document.activeElement === progress.current) {
      ref.current?.querySelector<HTMLElement>('[role="alert"] button')?.focus();
    }
  }, [busy]);
  return (
    <dialog
      className={dismissOnBackdrop ? "title-detail" : undefined}
      aria-label={title}
      ref={ref}
      onPointerDown={(e) => {
        startedOutside.current = dismissOnBackdrop && !busy && onBackdrop(e);
      }}
      onClick={(e) => {
        const dismiss = startedOutside.current && !busy && onBackdrop(e);
        startedOutside.current = false;
        if (dismiss) close();
      }}
      onCancel={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2>{title}</h2>
        <span role="status" ref={progress} tabIndex={-1}>
          {busy ? "Saving…" : ""}
        </span>
        <button
          data-initial-focus={dismissOnBackdrop ? "" : undefined}
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          ×
        </button>
      </header>
      <fieldset disabled={busy}>{children}</fieldset>
    </dialog>
  );
}
