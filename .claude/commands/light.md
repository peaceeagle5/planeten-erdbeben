---
description: Light mode – fast workflow for small projects (questions → code → checks → one review)
---

Switch this project to **light mode**: $ARGUMENTS

Light mode is for small things: a script, a small tool, a quick experiment,
something done in about a day, no UI beyond a page or two, no user data.

## The light workflow

1. **Questions – short.** Max 3 questions, only what you really need.
   Write a short spec (goal, done-when, edge cases) in `docs/specs/`
   with `Mode: light` at the top. Pascal confirms.
2. **Stack – no options.** Use the default (Python, plus Flask/PostgreSQL only
   if needed). Say in one line what you'll use. Only offer options if Pascal asks.
3. **Plan + code** – tests first, as always.
4. **`make check`** – same checks as full mode, no shortcuts.
5. **One review** – the `reviewer` agent only. In light mode it also does a
   quick QA pass (spec's done-when + obvious edge cases) and a quick
   security glance (secrets, SQL, input).
6. **Docs – minimal.** In light mode you (not the documenter) keep the README
   correct (what it does, how to run it) and add a CHANGELOG line.
7. **Commit.**

Skipped in light mode: stack options, threat model, design step, QA agent,
security agent, documenter, teacher.

## Safety rules – these switch things back on automatically

- The project starts handling **user data, logins, uploads, payments or is
  put on the internet** → run the `security` agent review before the next
  commit, even in light mode. Tell Pascal why.
- The project gets **more than 2 screens** → suggest the design step.
- The project grows past roughly **a day of work or several features** →
  suggest switching to full mode (`/full`).

Always ask Pascal before switching – he decides.
