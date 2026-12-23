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
            <h3>v{version} · Safer title edits</h3>
            <p>
              Click outside a title to close it. If you’ve made changes, choose whether to keep
              editing or discard them. The close button stays in reach on long pages.
            </p>
            <p>Jump back to a failed action or to Mark watched without losing your edits.</p>
            <p>Retry unavailable listings in small batches, with progress as results arrive.</p>
            <h3>v1.2.0 · Decide what to watch</h3>
            <p>
              Filter by runtime, genre and streaming service. Try Pick for me or sort by rating,
              date added, length or year. My priorities restores your custom order.
            </p>
            <p>Save who recommended a title and find it by searching their name.</p>
            <h3>v1.1.1 · Safer watched dates</h3>
            <ul>
              <li>Catch incomplete dates and choose which date to keep when two edits conflict.</li>
              <li>Keep your CSV selected when switching between Queue and Watched.</li>
              <li>Reach Undo with the keyboard and see clearer spacing in search and tabs.</li>
            </ul>
            <h3>v1.1.0 · Your viewing history</h3>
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
