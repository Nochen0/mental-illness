import { useId, useRef, type ReactNode } from "react";

// Material Design "info outline" glyph (Apache 2.0), the same as the phone app's
const INFO = "M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z";

type Props = { label: string; warn?: boolean; children: ReactNode };

export function InfoButton({ label, warn, children }: Props) {
  const bubble = useRef<HTMLDialogElement>(null);
  // ties the bubble's position to this button, see .bubble
  const anchor = `--info-${useId().replace(/\W/g, "")}`;

  return (
    <>
      <button className="info" aria-label={label} aria-haspopup="dialog" style={{ anchorName: anchor }} onClick={() => bubble.current?.showModal()}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d={INFO} />
        </svg>
      </button>
      {/* modal, so the click that closes it can't also press a control behind it; the backdrop is part of the dialog */}
      <dialog ref={bubble} className={warn ? "bubble warn" : "bubble"} aria-label={label} style={{ positionAnchor: anchor }} onClick={() => bubble.current?.close()}>
        {children}
      </dialog>
    </>
  );
}
