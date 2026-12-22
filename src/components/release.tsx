import { version } from "../../package.json";
import { useState } from "react";
import { Modal } from "./modal";

export function Release() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="release" onClick={() => setOpen(true)}>
        Changelog <span>v{version}</span>
      </button>
      {open && (
        <Modal title="Changelog" busy={false} close={() => setOpen(false)}>
          <div className="changes">
            <h3>v{version} · Your viewing history</h3>
            <ul>
              <li>
                Mark a movie or series watched, save a date and find it again by title or note.
              </li>
              <li>Check ratings and open film pages from the title details.</li>
              <li>Bring film lists in and out of Letterboxd with CSV files.</li>
            </ul>
            <h3>v1.0.1 · Safer edits</h3>
            <p>
              Protect drafts during saves, retry missing listings and navigate more easily with a
              keyboard or a small screen.
            </p>
            <h3>v1.0.0 · Watchlist</h3>
            <p>
              Rank movies and series across devices and find what you can watch tonight on your
              services.
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
