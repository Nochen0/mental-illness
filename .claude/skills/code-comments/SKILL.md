---
name: code-comments
description: House rule for how (and whether) to write comments in code. Use this whenever you are about to add a comment to any file, or review/refactor code that has comments — before writing a comment, check it against this skill.
---

# Comments

Default to **no comments**.

Only comment when one of these applies:

- A **weird/non-obvious decision** was made (the code looks wrong but isn't).
- A **technical/architectural decision** was made (why this approach over the obvious alternative).
- There's a **caveat** (a limitation, edge case, or thing that will bite someone later).
- It's about **config** (a setting's value/implication isn't self-evident from its name).

Never comment to:

- Restate what the code does.
- Reference the current task, a fix, or an issue number.

Format: concise, no prose. Short phrase or single line, not a paragraph or docstring block.
