---
description: Language rules – Python or Rust for each part (used inside /choose-stack)
---

These rules are used by `/choose-stack` when building each stack option.
They can also be run alone to re-check a language choice later.

Read the approved spec in `docs/specs/`. Split the project into its parts
(for example: web pages, API, data import, number crunching, CLI tool).

For EACH part, decide: **Python** (default) or **Rust**.

## Rule: Python unless there's a real reason for Rust

Choose **Rust** only if at least one of these is true for that part:

| Signal | Example |
|---|---|
| Startup time matters | A command-line tool or app that's launched many times a day |
| Heavy CPU work | Parsing big files, image/audio processing, simulations, many calculations in a loop |
| Steady low latency | Must answer in milliseconds, no hiccups, under constant load |
| Low memory / small device | Raspberry Pi, embedded, runs 24/7 next to other things |
| Must ship as one small file | A tool someone runs without installing Python |

Stay with **Python** when the part mostly:
- waits on a database, an API or the network (most Flask apps – Rust won't make the waiting faster)
- is a prototype, or the idea is still changing
- uses libraries that only exist in Python (data science, ML, many APIs)

## If unsure: measure, don't guess

Build it in Python first, measure it (`python -m cProfile`, or time it).
Only move the slow part to Rust if it's actually too slow.

## Mixing both

Python and Rust can work in one project:
- **Rust inside Python:** the slow function written in Rust and called from Python (PyO3 + maturin).
- **Separate programs:** a Rust tool or service that the Python app calls.

## Output

Inside `/choose-stack`: put the language per part into each option.
When run alone: tell Pascal in 2–3 plain sentences what you'd choose and why,
ask "Passt das so?", and update the table in `docs/decisions/<spec-name>-stack.md`.
