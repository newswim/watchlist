import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function PosterViewer({ title, path, close }: { title: string; path: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const panel = viewport.current!;
    panel.scrollLeft = (panel.scrollWidth - panel.clientWidth) / 2;
    panel.scrollTop = (panel.scrollHeight - panel.clientHeight) / 2;
  }, [zoom]);
  const [largeFailed, setLargeFailed] = useState(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="poster-viewer"
      aria-label="Poster"
      onCancel={(event) => {
        event.stopPropagation();
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget || event.target === viewport.current) close();
      }}
    >
      <button className="poster-close" aria-label="Close poster" onClick={close}>
        ×
      </button>
      <div
        ref={viewport}
        className="poster-viewport"
        tabIndex={zoom > 1 ? 0 : -1}
        aria-label="Poster image"
        role="region"
      >
        <Image
          className="expanded-poster"
          style={{ width: "calc(var(--fit-width) * " + zoom + ")" }}
          width={780}
          height={1170}
          loading="eager"
          src={"https://image.tmdb.org/t/p/" + (largeFailed ? "w185" : "w780") + path}
          alt={title + " poster"}
          onError={() => setLargeFailed(true)}
        />
      </div>
      <div className="poster-zoom" role="group" aria-label="Poster zoom">
        <button aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}>
          −
        </button>
        <button aria-label="Fit poster" title="Fit poster" onClick={() => setZoom(1)}>
          <span aria-live="polite">{zoom * 100}%</span>
        </button>
        <button aria-label="Zoom in" disabled={zoom === 3} onClick={() => setZoom(zoom + 0.5)}>
          +
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

export function DetailPoster({ title, path }: { title: string; path: string }) {
  const [expanded, setExpanded] = useState(false);
  const [missing, setMissing] = useState(false);

  if (missing) return null;
  const base = "https://image.tmdb.org/t/p/";
  return (
    <>
      <button
        className="detail-poster"
        aria-label={"Expand poster for " + title}
        aria-haspopup="dialog"
        onClick={() => setExpanded(true)}
      >
        <Image
          src={base + "w185" + path}
          width={124}
          height={186}
          alt=""
          onError={() => setMissing(true)}
        />
      </button>
      {expanded && <PosterViewer title={title} path={path} close={() => setExpanded(false)} />}
    </>
  );
}
