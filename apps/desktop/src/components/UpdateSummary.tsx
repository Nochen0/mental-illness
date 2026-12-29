import { parseNotes } from "@mental-illness/protocol";
import { useRef } from "react";
import type { Offer } from "../hooks/useUpdate";
import { ReleaseNotes } from "./ReleaseNotes";

export function UpdateSummary({ version, notes, date }: Offer & { notes: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const blocks = parseNotes(notes);

  return (
    <div className="update-summary">
      <p className="label">What's new</p>
      {blocks.filter((b) => b.kind === "bullet").slice(0, 2).map((b, i) => (
        <p key={i} className="dim">{b.text}</p>
      ))}
      <button className="link" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        Read full release notes →
      </button>
      <ReleaseNotes ref={dialog} version={version} date={date} blocks={blocks} />
    </div>
  );
}
