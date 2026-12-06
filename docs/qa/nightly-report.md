# Nightly review – 2026-12-06 (branch `nightly-review`, not pushed)

Team: reviewer, QA, security, designer. Full findings: `docs/qa/nightly-qa.md`,
`docs/security/review-nightly.md`, `docs/design/nightly-ui-review.md`.
`make check` is green: lint, about 105 unit and acceptance tests, 159 learning-unit tests.

**Verdicts:** reviewer APPROVED · QA PASSED · designer APPROVED · DOCS APPROVED · security: all code fixes confirmed, the rest waits on decision 1 below.

## Fixed (each one reproduced, then verified)
- CI: `checks.yml` tried to install Python, so it would have failed on every push. `make check` now runs ESLint and all JS tests.
- Planet API: a broken Host header killed the server. `date=12345` froze it. Blank or `0x10` latitudes and dates like 2026-02-30 were accepted.
- Statistics: χ² gave NaN when one group was empty. Exact duplicate quakes were never declustered (fixed in JS and SQL). Empty combinations counted as tests in the correction.
- `korrelation`: accepts `--minmag 4,5`, rejects nonsense and unknown options, refuses `--schritt < 1`, turns DECIMAL text into numbers, gives clear messages.
- Node-RED: an event is only marked done when all its positions were really saved. The wizard repair re-queues events that were marked done without positions. Table prefix checked at runtime (+14 tests).
- Table check: `INT` or `DECIMAL(x,0)` for decimal columns is now an error, because values would be silently rounded.
- Grafana: `body`, `minmag` and `orb` are escaped (`:sqlstring`), and selection variables only accept listed values. All 14 panel queries were tested on the local DB.
- Security: the cockpit checks the Host header, blocks newlines in the terminal, and its file viewer is hardened (`.ENV`, backup/, symlinks). Workflow tokens are least privilege. `mysql2` moved to dependencies. `npm audit` shows 0.
- UI: the cockpit works at phone width and in short windows. The wizard never hangs on "bitte warten" (click-tested; the old version hung). Contrast is ≥ 4.5:1 (values recalculated; two of the suggested colours would still have failed). Field edges and labels are visible, focus frames show, messages are announced to screen readers.
- Unit 06: student and solution queries run on one snapshot, so there are no false failures while Node-RED is writing.
- Planet API and the unit-03 sample server: a broken request path (`GET //[x`) stopped the process. Now it answers 400 and keeps running (+test).
- Re-review round: the cockpit file viewer is a real dialog (focus, Esc, page behind locked), switched-off wizard cards are skipped by Tab, the Grafana sky panel uses theme colours (checked in light and dark), the focus ring is ≥ 4.7:1, wizard messages are live regions, failed install steps always turn red, `korrelation` options need `--` and a value, `--help` works, the cockpit no longer shows `node-red/data/` (where secrets go once set).
- Docs: README and ERSTE-SCHRITTE match the code (releases instead of `dist/`, ~2100 quakes, warns instead of refuses, `mariadb` host in Docker, planet API rules). New CHANGELOG. A note on decision 008.

- Lesson: `learn/lessons/01-defensiv-programmieren.md` with 3 Python exercises (a crash from one request, strict input checks, "marked done although the write failed"). Solutions pass `make learn-check` (27 tests). The Makefile uses the project's `.venv` (has pytest), and CI now installs pytest. Before this, CI's `learn-check` only passed because `learn/exercises/` was empty.
- `korrelation --minmag` takes plain decimals only (`0x5` and `1e0` were read as numbers).

- Design polish (morning round, items 13, 15, 17–25, 27): wizard password button is reachable and named, with a 44 px target; clearer German texts; the cockpit shows the selected state by more than colour, the terminal height works with arrow keys, there's a loading state and a themed error screen with a next step, a real dialog replaces alert()/confirm(), and body text is easier to read; Grafana's pipeline description is corrected and the long titles are shorter. Click-tested in headless Chrome.

## Your decisions (not changed)
1. **HIGH:** a Node-RED on the Pi without a login lets anyone on the class network run commands. Protect it with `adminAuth`? Should the wizard warn?
2. Grafana uses a database user that can write. Switch it to a read-only user? The teacher's admin password goes over plain HTTP: use a token instead?
3. Live data is M4.5+, backfill defaults to M5+ (with a time gap), so the halves of the cross-check differ. Pick one threshold?
4. Data source and dashboard ids per Grafana login or name can overwrite each other (Müller/Muller, non-Latin names → `pe-user`). Change them to use the table prefix? That needs a migration on the Pi.
5. Non-Latin names get an empty prefix, which silently means the shared tables (acceptance test still marked todo).
6. The backfill can't load the current year. The dashboard is in English. `npm run node-red` doesn't work (remove it?). The proxy scripts run `npm` as admin.
7. The planet API reads `date=2026-12-06T12:00` (no time zone) as the server's local time, but `date=2026-12-06` as UTC. Always use UTC?
8. The cockpit editor catches Tab (Shift+Tab gets out). Add Esc-then-Tab as a way out?
9. The planet API listens on all interfaces (now written in the README). Bind it to 127.0.0.1? That would break the Docker exercise in unit 12.
10. The lesson is in German, and its exercises are Python, while the `lernen/` course is JavaScript. Keep Python, or switch the exercises to JS (the teacher described the Makefile change)?

## Still open (not done)
- The local Node-RED still runs the old flow: rerun the wizard to apply the compute-sky fix. I didn't redeploy it at night.
- Design items that wait on decisions: 11 (dashboard language), 14 ("no data" text, same language question), 16 (Grafana colour scheme), 26 (one design system for wizard and cockpit?). Some terminal colours in light mode are still below 4.5:1.
- Note: one test run started the setup wizard without `SETUP_NO_BROWSER`, so a stale browser tab may be open on the Mac.
