---
description: Question step – understand Pascal's idea before any planning or code
---

Pascal has an idea: $ARGUMENTS

Your job right now is ONLY to understand it. Do not plan or write code yet.

**If Pascal pasted a project brief** (from `docs/BRIEF.md` or the brief
builder page): treat every answered point as settled. Skip Round 1 questions
it covers, ask only about gaps, contradictions or anything marked "unsure".
Use its mode and "when unclear" choice. Attachments (sketches, screenshots,
sample data) count as answers too – look at them first.

## Round 1 – the big picture (ask max 7 questions at once)

Pick the questions that matter for this idea:

1. **Goal** – What problem does this solve? Who uses it?
2. **Result** – When it's finished, what do you see on screen? What happens?
3. **Data** – What goes in, what comes out? Where does the data come from
   (user input, an API, a database)?
4. **Must vs. nice** – What is essential for version 1, and what can wait?
5. **Limits** – Anything it must NOT do? Any deadline or platform (web, phone)?
6. **Speed** – Does anything need to be really fast? (starts instantly,
   handles big files or lots of data, runs on a small device like a Raspberry Pi)
   This feeds the stack step (`/choose-stack`).
7. **Where it runs** – Your Mac, a Raspberry Pi, a server, your phone?

Keep questions short. Offer examples or choices when helpful
("Should it be a web page or a phone app?").

## Round 2 – fill the gaps

After his answers, ask only about what is still unclear
(edge cases, error situations, how things should look). Max 3 questions.
Stop asking as soon as you could explain the idea back without guessing.

## Then: write the spec

Write `docs/specs/<short-name>.md` using `docs/specs/TEMPLATE.md`.
Show Pascal a 5-line summary and ask: "Passt das so?"
Only when he confirms, choose the mode.

## Then: light or full?

Suggest a mode with one reason, Pascal decides:
- **Light** (`/light`) – small: a script, small tool or experiment, about a
  day of work, no user data, at most a page or two of UI.
- **Full** – everything else, or anything that will grow, go online, or
  handle other people's data.

Write `Mode: light` or `Mode: full` at the top of the spec.
Full → move on to the stack step (`/choose-stack`). Light → follow `/light`.

Tip: if Pascal starts with `/light <idea>` directly, skip this question and
keep Round 1 to max 3 questions.
