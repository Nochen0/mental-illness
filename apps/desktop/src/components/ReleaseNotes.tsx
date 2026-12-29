import type { NoteBlock } from "@mental-illness/protocol";
import type { Ref } from "react";

type Props = { ref: Ref<HTMLDialogElement>; version: string; date: string | null; blocks: NoteBlock[] };

const DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

export function ReleaseNotes({ ref, version, date, blocks }: Props) {
  return (
    <dialog ref={ref} className="notes" aria-label="Release notes">
      <header>
        <div className="notes-icon" aria-hidden="true">↗</div>
        <div className="grow">
          <h1>Release notes · Version {version}</h1>
          {date && <div className="notes-date">{new Date(date).toLocaleDateString("en-GB", DATE)}</div>}
        </div>
        {/* a form with method="dialog" closes it without any script */}
        <form method="dialog">
          <button className="close" aria-label="Close release notes">×</button>
        </form>
      </header>
      <div className="notes-body">
        <p className="label">What's new</p>
        {blocks.map((b, i) =>
          b.kind === "heading" ? <h2 key={i}>{b.text}</h2> : <p key={i} className={b.kind === "bullet" ? "bullet" : undefined}>{b.text}</p>,
        )}
      </div>
      <footer>
        <form method="dialog">
          <button className="primary">Done</button>
        </form>
      </footer>
    </dialog>
  );
}
