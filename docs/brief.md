# Project Brief – Planeten & Erdbeben

> Paste this file (plus diagrams.md) at the start of a chat with Claude.
> The README has the full setup and usage details; this is the short version.

## 1. Goal
Find out whether planetary positions correlate with earthquakes, with an honest
statistical baseline, and use the project to teach a whole IoT/data pipeline
(API → Node-RED → database → Grafana) in class.

## 2. Users
- Me (Pascal), developing on the Mac with Docker
- My class at the BFW: everyone sets up their own copy on a shared Raspberry Pi
  (`192.168.100.133`) or locally in Docker, with their own tables and dashboard
- The teacher: runs the setup wizard once with a Grafana admin account

## 3. Core features (done)
- [x] Ingest: M4.5+ quakes from USGS every 5 minutes, backfill one year from the catalog
- [x] One control event per quake (same place, random time in the 2 years before) as baseline
- [x] Node-RED computes Sun, Moon and planet positions (from the quake location and from the Sun) and aspects
- [x] Tectonic plates (PB2002) from GitHub, quakes per plate via `ST_Contains`
- [x] Grafana dashboard: world map with plates, sky panel, solar system view (Business Charts),
      "View" switch in Grafana 13
- [x] Correlation finder (dashboard + `npm run korrelation`): declustering, corrected p-values,
      cross-check on the second half, warns about unfair comparisons (`--suche` skips them)
- [x] Setup wizard (Windows/Linux/macOS executables): configures DB, Node-RED and Grafana over the network
- [x] Per-person table prefix (`anna_mueller_events` …), shared plates
- [x] Local Docker environment (MariaDB, Node-RED, Grafana)
- [x] Learning path: 16 units with tests and the Lern-Cockpit (AE and FISI tracks)
- [x] Presentation, handouts, Windows proxy scripts, GitHub release workflow

## 4. Not in scope (later / maybe)
- Real-time alerts on new quakes
- Other data sources (EMSC, local seismometer)
- Tidal stress model instead of single Moon variables
- Hosting the dashboard publicly

## 5. Tech stack
- Runtime: **Node.js** (wizard, cockpit, tools), built as single executables (Node SEA + esbuild)
- Calculation: **astronomy-engine** (`src/planets.js`)
- Flow: **Node-RED** 5 with `node-red-node-mysql`
- Database: **MariaDB 11.8** / MySQL 8 (spatial types for plates)
- Dashboard: **Grafana 13** + plugin Business Charts (Apache ECharts)
- Local environment: **Docker Compose**
- External APIs: USGS earthquake feed + catalog, GitHub (fraxen/tectonicplates)
- CI: GitHub Actions (release documents)

## 6. Constraints
- Must work in the school network behind a proxy and on a shared Raspberry Pi.
- Pupils have different Grafana roles (Admin / Editor / Viewer) and their own Node-RED ports.
- No real passwords in the repo or in the learning package (`.env`, `flow_cred.json` git-ignored).
- Running the wizard again must be safe (existing data and other flows stay).

## 7. Definition of done
- [x] A pupil can set up their own pipeline with the wizard in one lesson
- [x] The dashboard shows quakes vs. control events and the correlation finder
- [x] Learning units cover every part of the project
- [ ] Solar system view per quake used in class (planned click interaction works, check in class)

## 8. Current status
- Status: feature-complete for class use; maintenance and learning
- Last done: table prefix in the imported Node-RED flow, self-written tables, flow export as JSON (2026-11-26)
- Next step: see docs/tasks.md

## 9. Notes for Claude
- I'm learning — explain new concepts briefly when they come up.
- UI texts, learning units and handouts are in German; code and README in English.
- After changing a function, a query or `src/planets.js`, the wizard must run again (or rebuild the programs).
- Never commit `meine-uebungen/`, `.env*`, `node-red/flow_cred.json`, `dist/`, `backup/`.
