# Changelog

All notable changes to this project. Newest first.
Releases v1.0.0 to v1.4.2 (2026-11-19 to 2026-11-26) are described on the
[GitHub releases page](https://github.com/peaceeagle5/planeten-erdbeben/releases); this file starts after them.

## [Unreleased] – 2026-12-06 (branch `nightly-review`)

Results of the nightly team review. Details: [docs/qa/nightly-report.md](docs/qa/nightly-report.md).

### Added
- `make check` runs ESLint, all JS unit tests, the new acceptance tests in `tests/acceptance/` and the
  learning units with their model solutions. CI (`checks.yml`) runs the same gate with Node.js.
- `npm run korrelation` accepts a German comma in `--minmag` (`--minmag 4,5`).
- `npm run korrelation` says "⚠ Kein Vergleich möglich" when quakes or control events have no values.
- Running the setup wizard again re-queues events that were marked as computed but have no saved positions.

### Changed
- Planet API (`app.js`): `date` must be an ISO 8601 date that really exists, with a year between 1600 and
  2500. `lat`, `lon`, `elevation` and `orb` must be plain decimal numbers; a blank value counts as missing.
  Bad input gives 400 with a message.
- `npm run korrelation` stops with exit code 1 on an unknown option, a missing value, `--schritt` below 1
  or a `--minmag` that is not a number from 0 to 10.
- Table check in the wizard ("Tabellen selbst schreiben"): `INT` or `DECIMAL(x,0)` for a decimal column is
  now an error, because the values would be silently rounded.
- Node-RED marks an event as computed only when all its positions were saved.
- Grafana: dashboard variables are escaped and accept only listed values.
- Lern-Cockpit and setup wizard: accessibility fixes (contrast ≥ 4.5:1, labels, visible focus, screen reader
  messages). The Lern-Cockpit is usable at phone width and in short windows.
- Lern-Cockpit checks the Host header and refuses newlines in terminal commands.
- `mysql2` is a runtime dependency now.

### Fixed
- Planet API: a broken Host header or request path crashed the server; `date=12345` froze it;
  `2026-02-30` was silently moved to 2 March.
- Statistics: χ² gave NaN when one group was empty; exact duplicate quakes were never declustered;
  empty combinations were counted as tests in the correction; DECIMAL values from the database were read as text.
- Setup wizard no longer hangs on "bitte warten" after an HTTP error or a cut-off stream.
- Learning unit 06: student and solution queries run on one snapshot, so correct answers are no longer
  marked wrong while Node-RED writes.
- CI: `checks.yml` tried to install Python and would have failed on every push.
- Lern-Cockpit file viewer refuses files outside the project, `backup/`, `.config*` and symlinks out.

### Docs
- README: programs come from the GitHub release (`dist/` is not in the repository); `korrelation` warns
  about unfair comparisons instead of refusing them; new sections for `make check`, the `korrelation`
  options and the planet API (which listens on all network interfaces); `flow-import.json` needs the DB
  host `mariadb` in Docker.
- ERSTE-SCHRITTE: the 2025 backfill gives about 2100 quakes (M5+) and takes 7–8 minutes.
- Learning unit 11, `docs/brief.md`, `docs/diagrams.md`: "warns" instead of "refuses"; event state diagram
  shows the wizard repair.
