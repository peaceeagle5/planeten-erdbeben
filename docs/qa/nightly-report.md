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

## Your decisions (answered 2026-12-06)
1. Node-RED on the Pi without a login: **open**, Pascal checks with the teacher.
2. Grafana DB user: **keep** read and write.
3. Backfill: **done**, M4.5+ for all, like the live feed (about 8500 quakes per year, ~30 min on the Pi).
4. Umlauts in ids: **done**, Müller → mueller (Müller and Muller no longer collide; Müller and Mueller share one). Existing umlaut users get a new dashboard id after rerunning the wizard.
5. **Done:** a name without Latin letters (Ольга) is refused; the wizard asks for a Latin spelling (Olga), in the page and on the server.
6. **Done:** backfill for the running year (2026), dashboard in German, `npm run node-red` removed. Proxy scripts keep admin rights (needed).
7. **Done:** a time without a zone counts as UTC.
8. **Done:** cockpit editor keeps Tab for indenting; Esc then Tab leaves it, with a visible hint and the reason (WCAG 2.1.2).
9. Planet API on all interfaces: **kept**.
10. Lesson in Python, course in JS: **kept** as is.
- Design 11/14 (German dashboard and "no data" text), 16 (Sunny Side Up colours in Grafana), 26 (wizard in Sunny Side Up with a light/dark switch): **done**, checked in light and dark.
- Terminal colours: **done**, all ≥ 4.5:1.

## Still open (not done)
- Decision 1 (teacher).
- Reviewer round: two bugs from my own edits were caught and fixed (cockpit page cut off by the terminal-colour edit; wizard backfill year list empty). New tests now guard both.
- The local Node-RED now runs the fixed flow (wizard rerun on local Docker, shared tables, 2313 quakes). My first rerun accidentally used the name-based prefix and created empty `pascal_events`, `pascal_body_positions`, `pascal_aspects` (26 test events). They are unused; delete them? (needs Pascal's ok)
- The Pi still runs the old flow and dashboard until the wizard is rerun there.
