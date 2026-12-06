# Nightly review – 2026-12-06 (branch `nightly-review`, not pushed)

Team: reviewer, QA, security, designer. Full findings: `docs/qa/nightly-qa.md`,
`docs/security/review-nightly.md`, `docs/design/nightly-ui-review.md`.
`make check` is green: lint, about 100 unit and acceptance tests, 159 learning-unit tests.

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

## Your decisions (not changed)
1. **HIGH:** a Node-RED on the Pi without a login lets anyone on the class network run commands. Protect it with `adminAuth`? Should the wizard warn?
2. Grafana uses a database user that can write. Switch it to a read-only user? The teacher's admin password goes over plain HTTP: use a token instead?
3. Live data is M4.5+, backfill defaults to M5+ (with a time gap), so the halves of the cross-check differ. Pick one threshold?
4. Data source and dashboard ids per Grafana login or name can overwrite each other (Müller/Muller, non-Latin names → `pe-user`). Change them to use the table prefix? That needs a migration on the Pi.
5. Non-Latin names get an empty prefix, which silently means the shared tables (acceptance test still marked todo).
6. The backfill can't load the current year. The dashboard is in English. `npm run node-red` doesn't work (remove it?). The proxy scripts run `npm` as admin.
7. Docs (for the documenter): `dist/` is git-ignored, "rund 1500 Beben" is really ~2100, the README says korrelation "refuses" unfair comparisons, the Docker host must be `mariadb`.

## Still open (not done)
- The documenter, teacher and the re-review rounds haven't run yet.
- Designer polish items 8, 9, 10 and the rest (modal dialog, keyboard on switched-off cards, Grafana light theme).
- The redeployed flow isn't in the local Node-RED yet: rerun the wizard to apply the compute-sky fix.
- Note: one test run started the setup wizard without `SETUP_NO_BROWSER`, so a stale browser tab may be open.
