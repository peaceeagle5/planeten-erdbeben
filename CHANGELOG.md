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
- Setup wizard: the running year can be backfilled (it fills the gap up to today). Year (1990 to now) and
  magnitude (4.5, 5, 6) are checked before Node-RED is called.
- Setup wizard: "Sunny Side Up" look of the Lern-Cockpit (colours, Cormorant/Lato fonts served offline via
  `/fonts.css`) and a light/dark switch at the top right. Without a saved choice it follows the system setting.
- Lern-Cockpit editor: Tab indents; Esc then Tab leaves the editor (Shift+Tab always goes back). A hint under
  the editor bar says so. Reason: keyboard users must be able to leave every field (WCAG 2.1.2, no keyboard trap).

### Changed
- Backfill defaults to **M4.5+**, the same threshold as the live feed (wizard and the Node-RED inject node,
  now labelled "Backfill 2025 M4.5+"). One year is about 8,500 quakes (USGS: 8,559 in 2025) and takes about
  30 minutes to compute, instead of about 2,100 quakes (M5+) in 7–8 minutes.
- Grafana dashboard is in German: panel titles ("Himmel beim gewählten Erdbeben (sonst beim neuesten)",
  "Erdbeben (M ≥ …)", "Sonnensystem beim gewählten Beben", "Zusammenhang-Finder", …), Pipeline fields
  (Erdbeben / Kontrollen / warten), variables (Datenquelle, Mindest-Magnitude, Himmelskörper, Orbis °,
  Zusammenhang, Schritt °, Nachbeben, Ansicht), the link "Neuestes Beben", signs, planets, aspects, moon phases
  and the "no data" hint. Variable values and SQL columns stay English. Colours: rose = earthquakes, blue =
  control events (was red / grey), amber and blue cell tints instead of red / green.
- Grafana dashboard and data source ids write out ä/ö/ü/ß like the table prefix (Müller → `mueller`), so
  "Müller" and "Muller" no longer overwrite each other ("Müller" and "Mueller" still share one).
  **Existing installs:** a person named with an umlaut gets a new dashboard id after running the wizard again;
  the old dashboard stays and can be deleted by hand in Grafana.
- Planet API: a time without a zone (`date=2026-12-06T12:00`) counts as UTC, like a date without a time.
  Before, it was read as the server's local time, so a Berlin and a UTC machine gave different skies.
- Setup wizard refuses a name without Latin letters ("Ольга", "李雷") and asks for a Latin spelling ("Olga"),
  on the page and on the server (install and flow export). Such a name gave an empty table prefix, which
  silently meant the shared tables.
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
- Lern-Cockpit terminal colours all reach a contrast of at least 4.5:1 on their background.

### Removed
- `npm run node-red` (it started the old global Node-RED setup, which this project no longer uses).

### Docs
- README: programs come from the GitHub release (`dist/` is not in the repository); `korrelation` warns
  about unfair comparisons instead of refusing them; new sections for `make check`, the `korrelation`
  options and the planet API (which listens on all network interfaces); `flow-import.json` needs the DB
  host `mariadb` in Docker.
- ERSTE-SCHRITTE, README, learning units 07/08/11, cheat sheet, `Setup-Ablauf.svg`: backfill at M4.5+
  (about 8,500 quakes a year, about 30 minutes); German dashboard names and colours.
- Learning unit 10 quiz: the Pipeline fields are called "Erdbeben" and "warten" now.
- `proxy-windows/README.md`, ERSTE-SCHRITTE, README: both proxy scripts need Windows admin rights, and why
  (machine-wide installs with winget; system WinHTTP proxy and winget settings).
- `lernen/README.md`: how to leave the cockpit editor with the keyboard, and why.
- README: planet API "no zone = UTC"; note on new Grafana ids for names with umlauts; wizard look and theme
  switch; names need Latin letters (also in ERSTE-SCHRITTE and learning unit 09).
- Learning unit 11, `docs/brief.md`, `docs/diagrams.md`: "warns" instead of "refuses"; event state diagram
  shows the wizard repair.
