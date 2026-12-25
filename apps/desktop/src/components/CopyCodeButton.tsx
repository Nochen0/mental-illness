import { useState } from "react";

export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className="link" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}>
      {copied ? "Copied" : "Copy pairing code"}
    </button>
  );
}
