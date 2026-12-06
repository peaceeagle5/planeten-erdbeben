# QA: nightly review (Planeten & Erdbeben, branch `nightly-review`)

"Spec" = README.md, ERSTE-SCHRITTE.md, docs/brief.md (no `docs/specs/` file exists for this project).
Tested 2026-12-06 on macOS (arm64), Node v26.13.1, local Docker only (MariaDB 11.8.9 on 127.0.0.1:3307,
Node-RED 5.0.10 on :1880, Grafana 13.3.1 on :3000). The class Pi was never contacted.

**Moving target:** other agents committed while QA ran. Start: `0ade475`. Re-checked on `2cd288f`
(clean `git archive` export, so uncommitted work by others didn't affect it). HEAD at hand-off: `6189db5`.
Every open bug below was re-checked on `2cd288f`; none of the later commits touch the code involved.
One finding (`korrelation --minmag abc` read as NaN) was fixed by `3904cb6` while I tested, so it's not listed.

## Test plan

| # | "Done when" / promise from the docs | Test | Type | Result |
|---|---|---|---|---|
| 1 | `npm run lernen` checks the exercises | ran it; with `LOESUNG=1` every model solution must pass | manual + `make check` | ✅ 159/160 pass, 1 skipped by design (own Git repo) when the DB is idle. ❌ flaky while the DB is written (BUG-1) |
| 2 | `npm run lernen:fisi` (FISI track) | ran it, with and without `LOESUNG=1`, 6× | manual | ✅ (same flakiness as #1) |
| 3 | Lern-Cockpit unit tests | `node --test lern-cockpit/cockpit.test.mjs` | unit | ✅ 11/11 |
| 4 | Build the programs | `node setup-wizard/build.js darwin-arm64`, `node lern-cockpit/build.js darwin-arm64` (cached Node, no download) | manual | ✅ ~3 s each, 140 MB |
| 5 | Built setup program works | `node tools/smoke-test.js dist/planeten-erdbeben-setup-macos-arm64` | smoke | ✅ all checks |
| 6 | Built Lern-Cockpit works | `node tools/smoke-test-cockpit.js dist/planeten-lern-cockpit-macos-arm64` | smoke | ✅ all checks |
| 7 | `npm run flow-import` / `npm run dashboard` write the import files | ran both, checked `git diff` | manual | ✅ committed files were up to date. Doc gap D4 |
| 8 | `docker compose up -d`: 3 services running, mariadb healthy | `docker compose ps`, `/api/health`, `curl :1880` | manual | ✅ |
| 9 | Wizard: name → own tables, test buttons, owner protection | wizard API from source: `/api/test` db/nodered/grafana, `/api/scan` on 127.0.0.1, owner conflict | manual + acceptance | ✅ owner conflict "Pascal" detected correctly |
| 10 | "Alles einrichten" → all green in about a minute, data arrives | full `/api/install` against a **throwaway** Node-RED container (copy of the volume without flows), prefix `juergen_qa_` | manual (E2E) | ✅ done in 15 s: 16 quakes + 16 controls, positions computed, plates idempotent (52 rows) |
| 11 | Backfill 2025 → "rund 1500 Erdbeben" | `/api/backfill` year 2025, M5 | manual (E2E) | ✅ works, but 2129 quakes (D2). Enrichment ~600/min, as documented |
| 12 | Grafana dashboard per person works | ran every panel query of the built dashboard (prefix `juergen_qa_`) through Grafana `/api/ds/query` | manual | ✅ 14/14 queries return rows |
| 13 | `npm run korrelation` (+ `--suche`, metrics, prefix) | ran on 2310 local quakes + messy options | manual + acceptance | ✅ core works. ❌ BUG-6, BUG-7, D3, U1 |
| 14 | Cockpit server: units, edit, run tests, reset, terminal limits | from source with work folder `qa-uebungen` (deleted afterwards) | manual | ✅ umlauts/emoji round-trip, `rm` refused, `;` refused, `cd ..` refused, tests/solutions read-only, reset keeps a backup. ❌ BUG-8 |
| 15 | Optional API `GET /api/sky` | messy lat/lon/date/orb | manual + acceptance | ❌ BUG-2, BUG-3 |
| 16 | Prefix from messy names (ä ö ü ß, accents, emoji, Cyrillic, Chinese, very long) | `prefixFromName` + dashboard uid | manual + acceptance | ❌ BUG-4, BUG-5 |
| 17 | `make check` green | on a clean export of `2cd288f` | gate | ✅ exit 0 (flaky locally while the DB is written, BUG-1; fails if a work folder is left over, BUG-10) |

**Acceptance tests added:** `tests/acceptance/` (`node --test tests/acceptance/`). They need no DB or internet.
15 pass; 5 are `todo` and fail on purpose until BUG-2, -3, -4, -6 and -7 are fixed (remove the `todo` then).
**They aren't in `make check` yet:** someone needs to add `tests/acceptance/` to `JS_TESTS` in the Makefile.
I didn't edit the Makefile because other agents were changing files at the same time.

Not tested: request bodies over 2 MB to the Cockpit (the permission system blocked the probe), real browser
clicks (no Playwright in this Node project), phone width, Windows/Linux executables, `npm run build-setup`
for all targets.

## Bugs

### BUG-1: SQL exercises (unit 06) mark correct answers wrong while Node-RED writes to the database
- **Severity:** major
- **Steps:** 1. `docker compose up -d` with the flow running (or right after a backfill, while positions are computed).
  2. `LOESUNG=1 node --test lernen/06-datenbank-sql/sql-praxis.test.js` (or `make check`, which runs it).
- **Expected:** the model solution always passes.
- **Actual:** it fails sometimes with "Ergebnis weicht ab". The test runs the pupil's query and the solution query one
  after the other on live data. Tasks 1, 3, 5, 6 and 7 count rows, so any insert in between gives different numbers.
  A pupil with a correct answer is told it's wrong, especially during the minutes after "Erdbeben laden"
  (ERSTE-SCHRITTE step 5.4), which is when pupils start on the exercises.
- **Evidence:** first `LOESUNG=1 npm run lernen:fisi` right after `docker compose up -d` gave `ℹ fail 2`; six later runs gave 0.
  Reproduced on an isolated copy DB (`qa_race`, deleted afterwards), with a writer inserting 1 quake every 50 ms
  (about Node-RED's enrichment rate):
  ```
  run 1: ℹ fail 0   run 2: ℹ fail 2   run 3: ℹ fail 0   run 4: ℹ fail 2   ... run 8: ℹ fail 2  run 9: ℹ fail 2
  Deins (erste 3 Zeilen):  [["8471"]]
  Erwartet (erste 3 Zeilen): [["8476"]]
  ```
- **Hint:** run both queries inside one `START TRANSACTION WITH CONSISTENT SNAPSHOT` (InnoDB REPEATABLE READ) so they see the same data.
- **Status:** open

### BUG-2: planet API freezes on a far-away date; it also listens on every network interface
- **Severity:** major
- **Steps:** 1. `PORT=3011 node app.js` 2. `curl 'http://127.0.0.1:3011/api/sky?lat=0&lon=0&date=12345'`
  (a plausible typo: someone types a number, and `new Date('12345')` is the year 12345). 3. `curl -m 5 http://127.0.0.1:3011/health`
- **Expected:** 400 "Invalid date" (or an answer within a second); the server keeps answering other requests.
- **Actual:** the request never returns. The CPU sits at 98 % and `/health` gets no answer, so the whole API is stuck
  until it's killed. `lsof` shows it listening on `*:3011` (all interfaces, `Access-Control-Allow-Origin: *`),
  so anyone on the school network could freeze it.
- **Evidence:**
  ```
  health: no answer within 5 s (exit 28)
  27183  98.1   01:16 node app.js
  computeSky timing: 3000-01-01 0 s · 5000-01-01 5 s · 9999-01-01 >8 s (timeout) · -001000-01-01 4 s
  ```
- **Hint:** limit the date range (e.g. 1900–2100) in `parseDate`; `server.listen(PORT, '127.0.0.1')`.
- **Status:** open (acceptance test `planet API: a far-away date answers within 3 s` is `todo`)

### BUG-3: planet API reads a blank latitude as 0 and accepts odd number formats
- **Severity:** minor
- **Steps:** `curl 'http://127.0.0.1:3011/api/sky?lat=%20&lon=0'`, `?lat=0x10&lon=0`, `?lat=0&lon=0&date=2026-02-30`
- **Expected:** 400 "Missing parameter: lat" for a blank value; hex and impossible dates refused.
- **Actual:** 200 for all three. A blank becomes latitude 0 (the equator), `0x10` becomes 16, and 2026-02-30 is silently moved to 2026-03-02.
- **Evidence:** `"observer": { "latitude": 0 ...` for `lat=%20`; `"latitude": 16` for `lat=0x10`; `"time": "2026-03-02T00:00:00.000Z"`.
- **Status:** open (acceptance sub-test `blank latitude is "missing"` is `todo`)

### BUG-4: a pupil with a non-Latin name silently ends up in the shared tables
- **Severity:** minor
- **Steps:** in the wizard, type the name `Ольга` or `李雷` (or check `prefixFromName` in `shared/tables.js`).
- **Expected:** her own tables, or a clear request to type the prefix by hand.
- **Actual:** the prefix becomes `""`, which means the shared tables `events`, ... The hint under the field does say so,
  but nothing stops her. Also `Łukasz Żółć` becomes `ukasz_zo_c_` (Ł and ł are dropped).
- **Evidence:** `"Ольга" -> ""`, `"李雷" -> ""`, `"Łukasz Żółć" -> "ukasz_zo_c_"`.
- **Status:** open (acceptance test `a pupil with a non-Latin name still gets own tables` is `todo`)

### BUG-5: two pupils can overwrite each other's Grafana dashboard (and share tables) without a warning
- **Severity:** minor
- **Steps:** run the wizard (Grafana part) as `Anna Müller`, then as `Anna Muller`. Or as two pupils with non-Latin names.
  Or as two long names that start the same.
- **Expected:** each pupil keeps their own dashboard, or gets a warning like the Node-RED "Eingerichtet von" check.
- **Actual:** the dashboard uid uses a different slug from the table prefix (ü→u, cut at 28 characters, `user` when
  empty) and is uploaded with `overwrite: true`. The second pupil replaces the first pupil's dashboard, which then
  reads the second pupil's tables. Long names collide on both the prefix (23 characters) and the uid.
- **Evidence:** the real install as "Jürgen QA" created `pe-jurgen-qa` while the prefix was `juergen_qa_`. Slug check:
  ```
  Anna Müller     dashboard uid pe-anna-muller  prefix "anna_mueller_"
  Anna Muller     dashboard uid pe-anna-muller  prefix "anna_muller_"
  Ольга / 李雷     dashboard uid pe-user         prefix ""
  Maximilian-Alexander von Hohenzollern A/B  -> same uid AND same prefix "maximilian_alexander_vo_"
  ```
- **Status:** open

### BUG-6: `korrelation --schritt 0.5` is accepted although the message says 1–180
- **Severity:** minor
- **Steps:** `node tools/korrelation.js --schritt 0.5`
- **Expected:** "--schritt muss zwischen 1 und 180 liegen.", exit 1 (as for `--schritt abc`).
- **Actual:** exit 0 and 720 groups with counts of 0–3 each; a χ² test on those counts doesn't mean anything.
- **Evidence:** `exit=0 lines=731`, rows like `359.5…360°  0,0 %  0,1 %  -100 %  0,317`.
- **Status:** open (acceptance test `korrelation: --schritt 0.5 is refused like the message says` is `todo`)

### BUG-7: a misspelled option is ignored silently, so the analysis runs with the wrong settings
- **Severity:** minor
- **Steps:** `node tools/korrelation.js --minmg 5` (typo for `--minmag`)
- **Expected:** "Unbekannte Option --minmg", exit 1.
- **Actual:** it runs with `M ≥ 0`, exit 0. The pupil believes they filtered for M5+.
- **Evidence:** `Mondphase (...) · M ≥ 0`, `exit=0`.
- **Status:** open (acceptance test `korrelation: a misspelled option is reported` is `todo`)

### BUG-8: Lern-Cockpit shows the old Node-RED credential secret and settings
- **Severity:** minor (local, needs the token; for the `security` agent)
- **Steps:** start `npm run lernen:ui`, then `GET /api/repofile?path=node-red/data/.config.runtime.json` with the token.
- **Expected:** refused, like `.env` and `*cred*` ("Diese Datei wird hier nicht angezeigt."). The code comment says "never secrets".
- **Actual:** 200, with `_credentialSecret` (the key that decrypts the old `flows_cred.json`). `node-red/data/settings.js` (27 KB)
  and `backup/zaehlung-vorher.txt` are served too. The 9.6 MB `backup/*.sql` is only refused because it's too big (413).
- **Evidence:** `{"content":"{\n \"instanceId\": ..., \"_credentialSecret\": \"<64 hex chars>\" ...}"}`;
  `node-red/data/settings.js -> 200 27609B`.
- **Hint:** an allow-list (the files the units link to) is safer than a block-list; at least block `node-red/data/` and `backup/`.
- **Status:** open

### BUG-9: the backfill can't load the current year, so months of quakes can never be loaded
- **Severity:** minor
- **Steps:** open the wizard's last page, look at "Jahr".
- **Expected:** a way to load 2026 up to today (live ingest only fetches the last day).
- **Actual:** the list starts at last year (`for (let y = thisYear - 1; ...)` in `setup-wizard/ui.html`). Everything between
  1 January and setup day is missing for good.
- **Evidence:** the local `events` table: `2025-11 153, 2025-12 158, 2026-11 165, 2026-12 16` (nothing for 2026-01 to 2026-10).
- **Status:** open (it's also possible Pascal wants it this way; question for him)

### BUG-10: a leftover practice folder breaks `make check`
- **Severity:** minor
- **Steps:** have a Cockpit work folder other than `meine-uebungen/` in the project (e.g. `smoke-uebungen/` left by an
  interrupted `tools/smoke-test-cockpit.js`, which is git-ignored but not lint-ignored), then `make check`.
- **Expected:** practice folders are ignored, as `meine-uebungen/` is.
- **Actual:** ESLint lints the copies of the unsolved exercises and fails.
- **Evidence:** with `qa-uebungen/` present: `'calculateCalories' is defined but never used ... ✖ 7 problems (7 errors)`, `make: *** [check-js] Error 1`.
  Gone after deleting the folder.
- **Status:** open

## Doc mismatches

- **D1** README "Quick start", step 1: "Start the program for your system from `dist/`". `dist/` is git-ignored, so a
  clone or ZIP has no programs there. They come from the GitHub Release (or `npm run build-setup`). Say where to download them.
- **D2** ERSTE-SCHRITTE step 5.4: "Nach ein paar Minuten zeigen die Zähler rund 1500 Erdbeben". With the default M5 the
  2025 backfill gives **2129** quakes (4258 events), and computing them takes about 7–8 minutes.
- **D3** README: "`npm run korrelation` ... a refusal where the stored controls are no fair baseline" / "refuses those
  comparisons". Only `--suche` skips them. A single run (e.g. `--metrik altitude --koerper Jupiter`) prints
  "⚠ Nicht aussagekräftig" and then the full table with p-values anyway.
- **D4** README project table + the `npm run flow-import` message: `node-red/flow-import.json` is written with DB host
  `127.0.0.1:3306`. In the Docker setup Node-RED needs `mariadb:3306` (127.0.0.1 is the Node-RED container itself).
  Unit 07 says so; the README and the CLI message ("Enter the DB login...") don't.
- **D5** README "Optional HTTP API ... port 3001" doesn't say that it listens on all network interfaces (see BUG-2).

## UX annoyances

- **U1** `korrelation --praefix gibtsnicht_` prints the raw English MySQL error `Table 'planeten_erdbeben.gibtsnicht_events'
  doesn't exist`. A German hint ("Tabellen mit Präfix ... gibt es nicht – Setup schon gelaufen?") would help pupils.
- **U2** `--koerper moon` / `Mond` are refused (case-sensitive, English only). The error lists the valid names, so this is mild.
- **U3** The "Gegenprobe" text calls a strong *opposite* effect in the second half "nicht bestätigt, wahrscheinlich Zufall"
  (e.g. `-40 %, p = 0,007`). Correct as "not confirmed", but confusing for pupils. Question for Pascal.
- **U4** `npm run node-red` is still in package.json, but README says that setup is no longer used and `node-red` isn't installed,
  so the script just fails with "command not found".
- **U5** The Lern-Cockpit serves its page without a token (200) and then every API call fails with 403. The setup wizard instead
  refuses at the page with a clear German sentence, which is easier to understand.

## What I started / changed (for clean-up)

- Started the existing compose stack (`docker compose up -d`; it had been stopped for 5 days). **Left running.**
- Created and **removed again:** the `qa-nodered` container + `qa-nodered-data` volume, the DB `qa_race`, the tables
  `juergen_qa_*`, the Grafana dashboard `pe-jurgen-qa`.
- Grafana data source `pe-db-admin` was re-saved by the wizard run (same values as before).
- Built `dist/planeten-erdbeben-setup-macos-arm64` and `dist/planeten-lern-cockpit-macos-arm64` (git-ignored, left in place).
- Re-ran `npm run flow-import` / `npm run dashboard` (no diff at the time).
- Added `tests/acceptance/` and this file. No product code changed.

## Re-test (2026-12-06, after the fixes)

Re-tested on `30caaf0`, then again on `8d590ac` (four more commits landed while I worked: `9b04231`, `4701582`,
`16c6579`, `8d590ac`). The verdict is for `8d590ac`. The gate runs used a clean `git archive` export, so
uncommitted work by other agents didn't affect them. Local Docker only; the class Pi was never contacted.

| Bug | Status | Evidence |
|---|---|---|
| BUG-1 unit 06 flaky while the DB is written | **fixed, verified** | Isolated copy DB `qa_race2` (4620 events, deleted afterwards). At the old rate (1 insert every 50 ms) the old test passed 5 of 5 times as well, so that rate no longer shows the bug. I raised the writer to 1 insert/ms (~470 inserts/s). **Control, old test (`d9373ae^`):** 5 of 5 runs `ℹ fail 3`. **Fixed test:** 10 of 10 runs `ℹ pass 8 ℹ fail 0` at the same rate (plus 10 of 10 at 50 ms). A wrong answer still fails ("Ergebnis weicht ab"). A correct answer written differently (lower case, other alias) passes, and so does one with ä ö ü ß and an emoji in a literal. Two statements are refused. An SQL error (`Table … doesn't exist`) fails only that task, and the next tasks are still checked correctly, so the transaction is closed cleanly. Tables are InnoDB, isolation is REPEATABLE-READ, so the snapshot works. Unit 11 doesn't query the DB in its tests. |
| BUG-2 planet API freezes on a far-away date | **fixed, verified** (freeze). The binding wasn't changed, but it's documented now (README, "Optional planet API") | `date=12345` → 400 in 0.02 s. `9999-01-01`, `1599-12-31`, `2501-01-01` → 400 "the year must be between 1600 and 2500". `1600-01-01` and `2500-12-31` → 200. `-001000-01-01` → 400. `/health` answers right after. A broken request path (`GET //[x`) → 400, the process keeps running (on `9b04231` and later). The server still listens on `*:3011` (all interfaces, `lsof`). README now says so in bold. Whether it should bind to 127.0.0.1 is the security agent's finding M4 and Pascal's decision, not an open QA bug. |
| BUG-3 blank latitude = 0, hex, impossible dates | **fixed, verified** | `lat=%20`, `lat=` and no `lat` → 400 "Missing parameter: lat". `0x10`, `1e1`, `Infinity`, `52,5`, `.5`, `5.`, emoji, 91, `lon=181` → 400. `2026-02-30`, `2026-02-29`, `T25:00` → 400. `2024-02-29` → 200. `orb` −1 / abc / 1000 → 400; 0 and 15 → 200. |
| BUG-6 `--schritt 0.5` accepted | **fixed, verified** | `0.5`, `0`, `-5`, `181`, `30abc` → "--schritt muss zwischen 1 und 180 liegen.", exit 1. `1`, `1.5`, `180` → exit 0. `--schritt` without a value → "Nach --schritt fehlt der Wert", exit 1. |
| BUG-7 misspelled option ignored | **fixed, verified** | `--minmg 5`, `--MINMAG 5`, `-minmag 5`, `--schritt=30`, a stray `extra` → "Unbekannte Option …" plus the list of valid ones, exit 1. `--minmag 4,5` → M ≥ 4.5, exit 0. |
| BUG-8 cockpit shows the Node-RED credential secret | **fixed, verified** | Cockpit started with `LERN_NO_BROWSER=1`, its own work folder `qa2-uebungen` (deleted afterwards). Got **403**: `node-red/data/.config.runtime.json` (also `.CONFIG…`, `.config.users.json`, `…json.backup`), `backup/…` (also `BACKUP/`), `.env`, `.ENV`, `.env.xampp`, `.Env.Xampp`, `.git/config`, `node_modules/…`, `../../.ssh/config`, `/etc/passwd`, `node-red/../.env`. A symlink in the work folder pointing to `../.env` → 403. A symlink pointing outside the project → 403. No token → 403, wrong Host → 403. Still **200**: `node-red/data/settings.js`. In this install it has no active `credentialSecret` or `adminAuth`, so nothing secret leaks today (see N2). |
| BUG-10 leftover practice folder breaks `make check` | **fixed, verified** | `make check` → exit 0 with `qa2-uebungen/` (a real cockpit copy) in the working tree, and with `smoke-uebungen/` in the clean export (`*-uebungen/` is in the ESLint ignore list). |

Not re-tested, because they're still open as decisions for Pascal (nightly report, "Your decisions"): BUG-4
(acceptance test still `todo`), BUG-5, BUG-9.

### Regression smoke (on `8d590ac` unless noted)

- `make check` on a clean export, against the local Docker DB (user `lernen`), with a leftover `smoke-uebungen/`: **exit 0**.
  The JS tests were 102: 101 pass, 1 todo (BUG-4, on purpose). Learning units: 159 pass, 1 skipped (own Git repo, as designed).
  Also exit 0 in the working tree on `30caaf0`, with `qa2-uebungen/` present.
- `npm run korrelation` against the local Docker DB: exit 0, 1307 main quakes vs 1307 controls (of 2310). `--suche`,
  `--metrik altitude --koerper Jupiter` and `--minmag 6` work. `--koerper Mönd` and a bad `--praefix` give clear messages.
- Setup wizard (`SETUP_NO_BROWSER=1`, port 8798): the page with the token → 200. Without the token → 403 with the German sentence.
  API calls without the token → 403. `/api/docker-preset` → ports 3307/1880/3000. `/api/test` db → "Verbunden mit MariaDB 11.8.9".
  `/api/test` nodered → owner conflict "Pascal" found, as before.
- Lern-Cockpit (`LERN_NO_BROWSER=1`, port 8797): page 200. `/api/state` lists the units. In the terminal, `node --version` →
  v26.13.1, and `node --test 01-js-werkzeuge` runs: 8 fail, which is right for unsolved exercises. Progress is saved.
- Planet API: see BUG-2/3. Normal requests (`lat=52.5&lon=13.4`, ISO with `Z`, `+01:00` and milliseconds) → 200.

### New findings (minor, not blocking)

- **N1 (minor):** `date=2026-12-06T12:00` (no zone) is read as the **server's local time** (answer `11:00:00Z` here in
  Berlin), but `date=2026-12-06` is read as UTC. The README lists both forms and doesn't say which zone applies. So a
  pupil on a UTC machine and one on a Berlin machine get different skies for the same URL. Either treat "no zone" as UTC,
  or say "local time of the computer running the API" in the README. Question for Pascal.
- **N2 (minor, for `security`):** the cockpit file viewer still shows `node-red/data/settings.js`. That's harmless today,
  but this is the file where Node-RED keeps `credentialSecret` and the `adminAuth` password hash once someone sets them
  (the nightly report suggests `adminAuth`). Blocking `node-red/data/` as a whole would close that.
- **U6 (cosmetic):** `korrelation --help` says "Unbekannte Option" (it does list the valid options, so that's fine).

### Clean-up for this re-test

Created and **removed again:** DB `qa_race2`, the work folder `qa2-uebungen/` (with its `.cockpit/` state), two scratch exports
of the repo, and my own planet API, wizard and cockpit processes (ports 3011, 3012, 8797, 8798 are free again). The compose
stack was left running as I found it. No product code was changed.

**Verdict: QA PASSED.** Every bug I re-tested is fixed. There are no open blockers or majors. N1, N2 and the decisions
on BUG-4/5/9 are minor and open.
