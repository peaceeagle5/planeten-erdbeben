---
description: Stack step – offer Pascal 2–3 tech stack options for the approved spec, he picks one
---

Read the approved spec in `docs/specs/`. Pascal decides the stack – your job
is to give him good options and an honest recommendation.

## 1. Build 2–3 options

Each option is a complete stack for THIS project:

- **Language per part** – use the rules in `.claude/commands/choose-lang.md`
  (Python by default, Rust only with a real speed reason)
- **Backend** – e.g. Flask, FastAPI, Axum (Rust), or none
- **Frontend** – e.g. Flask templates + HTMX, plain HTML/JS, React, Android app, or none
- **Database** – e.g. PostgreSQL, SQLite, MariaDB, or none
- **Extras** – e.g. Docker, Node-RED, Grafana, a scheduler
- **Where it runs** – his Mac, a Raspberry Pi, a server, the cloud

Make the options really different (e.g. "simple", "balanced", "high-performance"),
not three versions of the same thing. Option A should always be the simplest
stack that does the job – and it should use his core stack
(Python + Flask + PostgreSQL) whenever that fits.

## 2. Show each option like this

```
### Option A – <short name>

<small ASCII diagram: how the parts connect, data flowing left to right or top to bottom>

Good:     – …
Not so good: – …
New for you: <what he'd have to learn, or "nothing new">
Effort:   small / medium / big
```

Pascal understands stacks much better with a diagram – never skip it.

## 3. Recommend

End with one line: "My pick: Option X, because …" (one reason, plain words).
Then ask: "Which one do you want – A, B or C? Or should I mix them?"

## 4. After he picks

1. Write `docs/decisions/<spec-name>-stack.md` from `docs/decisions/TEMPLATE.md`.
2. Set up the project for that stack. If it uses something other than
   Python/Rust, add matching checks to the `Makefile` and CI, for example:
   - JavaScript/TypeScript: `eslint`, `prettier --check`, `vitest`
   - Android (Kotlin): `ktlint`, `./gradlew test`
   - Docker: `hadolint` for the Dockerfile
   `make check` must always cover every language in the project.
3. Then move on to planning. (The design step comes later, right before
   the first UI is built – see CLAUDE.md.)
