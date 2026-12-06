---
description: Design step – runs when UI work is next (or when Pascal types /design)
---

UI work is about to start. $ARGUMENTS

1. Tell Pascal: "We're about to build the UI – time for the design questions."
2. Hand over to the `designer` agent in **Mode 1 – DESIGN**, with the spec
   (`docs/specs/`), the stack decision (`docs/decisions/`) and what has been
   built so far. It starts with the UX questionnaire.
3. When Pascal has approved the mockup and `docs/design/<spec-name>.md`
   exists, add the screens and their states to the plan as tasks with tests,
   then continue coding.
