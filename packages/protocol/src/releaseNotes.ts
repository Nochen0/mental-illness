export type NoteBlock = { kind: "heading" | "bullet" | "text"; text: string };

// only what CHANGELOG.md sections use: headings, bullets and plain lines
export function parseNotes(notes: string): NoteBlock[] {
  return notes.split("\n").flatMap((line): NoteBlock[] => {
    const trimmed = line.trim();
    if (!trimmed) return [];
    const [, mark, text] = /^(#+|[-*])\s+(.*)$/.exec(trimmed) ?? [];
    if (!mark || !text) return [{ kind: "text", text: trimmed }];
    return [{ kind: mark.startsWith("#") ? "heading" : "bullet", text }];
  });
}
