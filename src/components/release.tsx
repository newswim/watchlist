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
            <p>
              Rate a movie or series and write a private note for each viewing. Open a title in
              Watched to log another viewing or revisit an earlier one.
            </p>
            <h3>v1.3.0 · Drag to reorder</h3>
            <p>
              In the full My priorities view, drag the dotted handle to move a title within or
              between priority groups. The new order appears immediately while it saves. You can
              still use the priority menu and arrows.
            </p>
            <p>
              Click or tap outside a dialog to close it. Unsaved title edits still ask for
              confirmation.
            </p>
            <h3>v1.2.2 · Clearer title details</h3>
            <p>
              Read the synopsis and compare viewing options in a wider panel. Scroll through details
              without moving the queue behind them.
            </p>
            <p>
              Open the poster full screen and zoom in for a closer look. Scan genres and see viewing
              options before marking a title watched. Use the information button beside the ratings
              to manage MDBList scores.
            </p>
            <p>
              Confirm before moving a title to Watched. Choose Mark unwatched to put it back in your
              queue.
            </p>
            <h3>v1.2.1 · Safer title edits</h3>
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
