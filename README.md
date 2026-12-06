# Planeten & Erdbeben

Do planetary positions correlate with earthquakes? Pipeline:

```
USGS earthquake feed ──> Node-RED ──> MySQL/MariaDB <── Grafana
                         (computes Sun, Moon and
                          planet positions itself)
```

**Learning units (German):** [lernen/](lernen/README.md) explains every part of the project with exercises
(`npm run lernen` checks them) and a cheat sheet for explaining it in class.

**Local environment without a Pi:** `docker compose up -d` starts MariaDB, Node-RED and Grafana on this PC
([compose.yaml](compose.yaml)); then `npm run setup` → "Lokale Docker-Umgebung". Step by step, in German:
[ERSTE-SCHRITTE.md](ERSTE-SCHRITTE.md). `node tools/lernpaket.js` packs project + learning units +
Docker environment into `dist/PlanetenErdbeben-Lernpaket.zip` (no executables, no real passwords; needs the `zip`
command, so run it on macOS or Linux).

## Quick start: setup wizard (for classes)

The setup wizard configures an **existing** database, Node-RED and Grafana over the network,
for example on a Raspberry Pi at `192.168.100.133`. Nothing has to be installed by hand.

[![Setup-Ablauf: was man eingibt und was im Hintergrund passiert](praesentation/Setup-Ablauf.png)](praesentation/Setup-Ablauf.png)

*The whole process on one page (in German). Vector version: [Setup-Ablauf.svg](praesentation/Setup-Ablauf.svg).*

1. Download the program for your system from the latest
   [GitHub release](https://github.com/peaceeagle5/planeten-erdbeben/releases/latest) and start it.
   (`dist/` is not in the repository. To build the programs yourself, see "Building the programs" below.)
   - Windows: `planeten-erdbeben-setup-windows-x64.exe` (double-click; on the first start
     Windows SmartScreen may warn about an unknown publisher: "More info" > "Run anyway")
   - Linux (PC): `planeten-erdbeben-setup-linux-x64`, Linux (Raspberry Pi 64-bit): `planeten-erdbeben-setup-linux-arm64`
     (`chmod +x` once, then run it). If it fails with `libatomic.so.1: cannot open shared object file`:
     `sudo apt install libatomic1` (Node.js 26 for Linux needs it; slim systems lack it).
2. A setup page opens in the browser. Enter your name and the server's IP address once; all address
   fields fill themselves. Then enter, separately:
   - **your Node-RED port** (everyone has their own, e.g. 1892, 1893, …). "Mein Node-RED finden" scans the
     server and lists every Node-RED with who set it up. Plus the editor login, if one is enabled.
   - **the MariaDB login** (from the teacher; not the Grafana login),
   - **your own Grafana account**.
   - The **table prefix** fills itself from your name (`anna_mueller_`): everyone gets their own tables in the
     shared database. The name needs Latin letters: a name like "Ольга" or "李雷" would give an empty prefix
     (which means the shared tables), so the wizard refuses it, on the page and on the server, and asks for a
     Latin spelling ("Olga"). "Lokale Docker-Umgebung" also reads the ports from `.env` (e.g. `DB_PORT=3307`).
   - **"Tabellen"** (database card): create them automatically, **write them yourself** (an exercise: the wizard
     shows which columns and keys are needed, runs your SQL and checks the result with suggested fixes,
     [shared/schema-spec.js](shared/schema-spec.js)), or **copy and paste** the ready SQL.
   - **"Wie?"** (Node-RED card): set up automatically, or **export the flow as JSON** (with your database address
     and prefix, without passwords) and import it in the Node-RED editor yourself.
   - When you write the tables yourself, columns for decimal values (coordinates, angles, distances) must keep
     their decimals: `DOUBLE`, or `DECIMAL` with decimal places such as `DECIMAL(9,6)`. The check reports
     `INT` or `DECIMAL(x,0)` there as an error, because the values would be silently rounded.

   Click **Verbindung testen** for each part, then **Alles einrichten**.
3. The wizard then
   - creates the database and your own tables (only missing ones; existing data is kept). Older tables get
     the new columns (positions seen from the Sun), and Node-RED recomputes their events,
   - installs `node-red-node-mysql` in Node-RED and adds or updates the tab "Planeten & Erdbeben"
     (other flows are not touched),
   - creates the Grafana data source and dashboard (in German), installs the plugin Business Charts for the
     solar system panel (needs a Grafana *server* admin), and in Grafana 13 sets up the "Ansicht" switch
     (Erdkarte / Sonnensystem),
   - waits until the first earthquakes arrive with computed positions.
4. On the last page you can load a year of earthquakes (backfill) and watch the counters. The default is
   M4.5+, the same threshold as the live feed. One year at M4.5+ is about 8,500 quakes (USGS: 8,559 in 2025),
   plus as many control events; Node-RED computes up to 600 events a minute, so one year takes about
   30 minutes. The running year can be loaded too: it fills the gap up to today. Other choices: M5 or M6,
   any year from 1990.

The wizard page uses the same "Sunny Side Up" look as the Lern-Cockpit and has a light/dark switch at the
top right. Until you pick one, it follows the system's light/dark setting, like the cockpit. (Both store the
choice under the same name, `lc.theme`, but the browser keeps it per address and port, and the two programs
run on different ports, 8790 and 8791. So in practice each remembers its own choice.)

Each part can be switched off. Running the wizard again is safe. It also repairs events that were marked
as computed although no positions were saved (an earlier write failed): they are queued again, and Node-RED
computes them on its next runs.

Several people on one Pi:
- The wizard writes "Eingerichtet von: <name>" into the Node-RED tab. If someone else's name is already there
  (wrong port), it stops and only continues after "Trotzdem überschreiben" is ticked.
- Every person gets their own Grafana dashboard, "Planeten & Erdbeben (<name>)". Click a quake on the map:
  the sky panel ("Himmel beim gewählten Erdbeben") and the solar system ("Sonnensystem beim gewählten Beben")
  show that quake; the link "Neuestes Beben" goes back to the latest one. In Grafana 13 (dynamic dashboards)
  the "Ansicht" switch at the top changes between Erdkarte and Sonnensystem
  ([grafana/dynamic-layout.js](grafana/dynamic-layout.js)); older Grafana versions show both side by side.
- The dashboard is in German (titles, variables, legends, signs, planets, aspects). Variable values and SQL
  columns stay English, so `queries.sql` and links with `var-body=Moon` keep working. Colours: rose =
  earthquakes, blue = control events.
- If you are named with ä/ö/ü/ß, Grafana ids write them out like the table prefix: "Müller" gets
  `pe-mueller` (dashboard) and `pe-db-<login>` (data source, from the Grafana login). So "Müller" and
  "Muller" no longer overwrite each other ("Müller" and "Mueller" still share one). **Existing installs:**
  after running the wizard again, such a person gets a *new* dashboard (and a new data source, if the Grafana
  login has an umlaut). The old one (e.g. `pe-muller`) stays and can be deleted by hand in Grafana.
- **Looking for correlations:** the "Zusammenhang-Finder" panels at the bottom compare a Moon position (phase,
  height above the quake region, distance) between quakes and control events, with or without aftershocks.
  `npm run korrelation` does the same for every metric and body, with corrected p-values, a cross-check on
  the second half of the data, and a warning where the stored controls are no fair baseline
  ([src/correlation.js](src/correlation.js), learning unit 11; options under "Correlations in the terminal").
- Grafana **Admins** get their own data source. **Editors** cannot create data sources; they choose an
  existing one. So the teacher runs the wizard once with an admin account, and pupils then pick
  that data source. Viewers cannot create dashboards.
- Everyone shares **one database but has their own tables**: the wizard puts the name in front, e.g.
  "Anna Müller" gets `anna_mueller_events`, `anna_mueller_body_positions` and `anna_mueller_aspects`
  (field "Tabellen-Präfix", filled in from the name and editable). The tectonic plates (`plates`,
  `plate_points`) are shared. Node-RED reads the prefix from the tab variable `TABLE_PREFIX`, and the
  dashboard queries are built with it. Clear the field to share the plain tables `events`, ... instead
  (duplicate quakes are then ignored). Classes set up before the prefix existed: running the wizard again
  starts new, empty personal tables; the old shared tables stay untouched.

Requirements on the servers:
- **MariaDB/MySQL** must be reachable from the network. On Raspberry Pi OS set
  `bind-address = 0.0.0.0` in `/etc/mysql/mariadb.conf.d/50-server.cnf`, and use a user that may log in
  from other hosts (`'name'@'%'`).
- **Node-RED** needs internet access (USGS, GitHub for the plate boundaries, and npm for `astronomy-engine`/`node-red-node-mysql`), and
  `functionExternalModules: true` in `settings.js`, which is the default.
  Behind a proxy: see [LABOR-PROXY.md](LABOR-PROXY.md) (German).
- **Windows PCs behind the school proxy:** `npm install`, git and winget need the proxy too.
  [proxy-windows/](proxy-windows/README.md) (German) has two double-click scripts: one enters the proxy into
  npm, git, pip, winget and the environment, the other installs Node.js, Git and ripgrep. Both need
  **Windows admin rights**: the installer puts the programs in for all users, and the proxy script sets the
  system-wide WinHTTP proxy and winget's proxy (only that step runs elevated; npm, git and pip stay in the
  user's own profile). Details in the folder's README.
- **Grafana** needs an Admin login. The solar system panel needs the plugin **Business Charts**
  (`volkovlabs-echarts-panel`, Apache ECharts). The wizard installs it if the login is a Grafana *server* admin
  and Grafana has internet; otherwise: `sudo grafana cli plugins install volkovlabs-echarts-panel` and restart
  Grafana. Without it only that one panel stays empty. (The Docker environment preinstalls it.)

Building the programs (needs Node.js 25.5+, downloads the official Node.js binaries once). The two `build` commands
need macOS or Linux, because the build script calls `/usr/bin/unzip` and `/usr/bin/tar`; running from source does not
use it:
```
npm install
npm run build-setup                       # dist/: Windows x64, Linux x64, Linux arm64
node setup-wizard/build.js darwin-arm64   # optional: macOS
npm run setup                             # run the wizard from source instead
npm run build-cockpit                     # dist/: Lern-Cockpit for Windows x64, Linux x64, Linux arm64
npm run lernen:ui                         # run the Lern-Cockpit from source instead
```

## Project layout

| Path | What |
|---|---|
| `src/planets.js` | The calculation (astronomy-engine): positions seen from the quake location and from the Sun. Used by the API and copied into the Node-RED flow. |
| `src/correlation.js` | Correlation finder: quakes vs. control events per bin, declustering, corrected p-values, fairness check. `npm run korrelation` ([tools/korrelation.js](tools/korrelation.js)) |
| `app.js` | Optional HTTP API: `GET /api/sky?lat=&lon=&date=` (port 3001; Grafana uses 3000). `npm run api`. See "Optional planet API" below |
| `db/schema.sql` | Tables: `events` (quakes + control events), `body_positions` (incl. `helio_lon_deg`, `helio_dist_au`), `aspects`, shared `plates`, `plate_points`. The wizard creates the first three per person with a prefix ([shared/tables.js](shared/tables.js)) |
| `node-red/flow-builder.js` | Builds the Node-RED tab from `node-red/functions/*.js`. `npm run flow-import` writes `flow-import.json` for Menu > Import. Its DB host is `127.0.0.1:3306`: in the Docker environment change it to `mariadb:3306` in the MySQL config node (inside the Node-RED container, `127.0.0.1` is the container itself) |
| `grafana/queries.sql` | All panel queries. `grafana/dashboard-builder.js` turns them into the dashboard (`npm run dashboard`) |
| `grafana/solar-system.echarts.js` | Drawing code of the solar system panel (Business Charts / Apache ECharts) |
| `grafana/dynamic-layout.js` | Rows with show/hide rules for the "Ansicht" switch (dashboard schema v2, Grafana 13) |
| `setup-wizard/` | The wizard: `server.js` (local web server), `ui.html` (page), `lib/` (one module per server, `docker-env.js` for the Docker ports), `build.js` |
| `proxy-windows/` | Windows scripts for the school proxy (npm, git, winget) |
| `shared/` | Code used in several places: table names and prefix, schema check, embedded files and build of the single-file programs |
| `lernen/` | Learning units (German) with exercises, tests and sample solutions |
| `lern-cockpit/` | Browser page for the learning units, with editor, check button and terminal. `npm run lernen:ui` |
| `tools/` | Command-line scripts: correlation finder, packaging, smoke tests of the built programs |
| `praesentation/quellen/` | Python scripts (ReportLab) that generate the PDF handouts in `praesentation/` and `proxy-windows/`; how to run them: `stil.py` |

After changing a function, a query or `src/planets.js`, run the wizard again (or rebuild the programs) to
update Node-RED and Grafana.

## Checks

```
npm install
make check
```

`make check` runs ESLint, the unit tests, the acceptance tests in `tests/acceptance/` (no database or
internet needed), and the learning units with their model solutions (`LOESUNG=1 npm run lernen`). The
learning units need the database from `docker compose up -d`. CI (`.github/workflows/checks.yml`) runs the
same gate on every push.

## Correlations in the terminal

`npm run korrelation` reads the computed events (database login from `.env`, like the learning units).
Options come after `--`:

```
npm run korrelation                                              # Moon phase, 30° bins, all quakes
npm run korrelation -- --metrik altitude --koerper Moon --minmag 4,5
npm run korrelation -- --suche --minmag 5                        # try every metric and body
```

| Option | Meaning |
|---|---|
| `--metrik <name>` | `moon-phase` (default), `altitude`, `sun-angle`, `dist-earth`, `dist-sun` |
| `--koerper <name>` | `Moon` (default), `Sun`, `Mercury`, `Venus`, `Mars`, `Jupiter`, `Saturn`, `Uranus`, `Neptune`, `Pluto` (English, case-sensitive) |
| `--schritt <deg>` | Bin width in degrees, 1–180 (default 30) |
| `--minmag <M>` | Minimum magnitude, 0–10 (default 0). A German comma works: `4,5` |
| `--praefix <p>` | Use your own tables, e.g. `anna_` |
| `--suche` | Try all metrics and bodies, show the best hits |
| `--mit-nachbeben` | Keep aftershocks (no declustering) |

An unknown or misspelled option, a missing value, or a value out of range stops with a message and exit
code 1 (e.g. `Unbekannte Option "--minmg"`). If quakes or control events have no values (not computed yet,
or `--minmag` too high), it prints "⚠ Kein Vergleich möglich" instead of a table. For a comparison without a
fair baseline (slow planets, see "Reading the results") a single run prints "⚠ Nicht aussagekräftig" and
then still shows the table; only `--suche` leaves those combinations out.

## Optional planet API

`npm run api` starts a small HTTP server on port 3001 (`PORT=3011 node app.js` for another port). It
listens on **all network interfaces**, not only on this computer, so anyone on the same network can reach it.

| Request | Answer |
|---|---|
| `GET /api/sky?lat=52.52&lon=13.405&date=2026-11-19T18:00:00Z` | 200, positions of Sun, Moon and planets |
| `GET /health` | 200, `{"status": "ok"}` |
| any other path | 404. A method other than GET: 405 |

- `lat` (−90…90) and `lon` (−180…180) are required. Optional: `elevation` (−500…10000 m, default 0) and
  `orb` (0…15°, default 8). Only plain decimal numbers count: a blank value is "missing", `0x10` or `1e3`
  is invalid.
- `date` is ISO 8601: `2026-11-19`, `2026-11-19T18:00`, `2026-11-19T18:00:00Z`, or with a zone like
  `+01:00`. **No zone means UTC**, for a date alone and for a date with a time: `2026-12-06T12:00` is the same
  moment as `2026-12-06T12:00Z`, on every computer. Without `date` the API uses the current time. The day must exist (`2026-02-30` is refused), and
  the year must be between 1600 and 2500, because the calculation gets very slow far from today.
- Bad input gives **400** with a message, for example:

  ```
  $ curl "http://localhost:3001/api/sky?lat=0&lon=0&date=12345"
  {
    "error": "Invalid date: use ISO 8601, e.g. 2026-11-19T18:00:00Z"
  }
  ```

## Local Docker environment

The services from [compose.yaml](compose.yaml):
- `docker compose up -d` / `stop` / `start`. The containers restart on their own whenever Docker runs, unless you
  stopped them.
- MariaDB on **127.0.0.1:3306**, Node-RED on 1880, Grafana on 3000 (`admin` / `admin-lernen`). The database logins
  are in [compose.yaml](compose.yaml). They are for learning only.
- If a port is taken (for example 3306 by XAMPP), set `DB_PORT`, `NODERED_PORT` or `GRAFANA_PORT` in a file `.env`
  next to `compose.yaml`, e.g. `DB_PORT=3307`.

## How the data is collected

- **Ingest:** every 5 minutes the M4.5+ quakes of the last day are fetched from USGS; the backfill
  button loads one year from the USGS catalog, by default also M4.5+ (about 8,500 quakes a year; USGS
  returns at most 20,000 per request, so one year fits). Every quake is stored together with one **control event**:
  same place, random time in the 2 years before. The control events are the baseline: without them, any
  distribution you see might simply be how the planets are distributed anyway.
- **Enrich:** every minute Node-RED takes up to 600 events without positions, computes the positions of
  Sun, Moon and the planets (20 per second), and writes them with the aspects. Failures are retried
  on the next run.
- **Plates:** at start and then weekly Node-RED loads the tectonic plates (PB2002, Bird 2002) from
  [GitHub](https://github.com/fraxen/tectonicplates) into `plates` (outline as geometry) and `plate_points`.
  The map shows the plate boundaries, and a bar chart counts the quakes per plate (`ST_Contains`).

## Reading the results

- Compare earthquakes (rose) with control events (blue). With 12 signs × 10 bodies × 45 body pairs × 5 aspects,
  a few will differ by chance alone; treat a difference as real only if it holds up on a new time range.
- Aftershocks cluster in time, so one big quake can add hundreds of events with nearly the same sky.
  For statistics, decluster: "Nachbeben: Nur Hauptbeben" in the Zusammenhang-Finder, or `npm run korrelation`
  (default: a quake drops out if a stronger one was within 3 days and 300 km).
- The control events lie in the 2 years before each quake. That is a fair baseline only for things that repeat
  many times in that time (the Moon). For slow planets quakes and controls see different years, so any
  difference says nothing. `npm run korrelation` warns about those comparisons ("⚠ Nicht aussagekräftig")
  but still prints the table; only `--suche` leaves them out.
- The physically plausible link is **tides** (Sun + Moon). Published studies find small effects of
  tidal stress on quake timing. Moon phase, Moon distance and Moon altitude are the most promising
  variables. Tidal forces from the planets are many orders of magnitude weaker.
