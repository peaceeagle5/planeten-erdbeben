# Decisions – Planeten & Erdbeben

> One short entry per important choice, newest on top.
> Taken from the README, code and git history on 2026-12-01.
> Where the alternatives weren't written down, the "Options" are reconstructed. Correct them if you weighed other things.

---

## 010 — Pupils write tables themselves or copy SQL (optional)
**Date:** 2026-11-26 · **Status:** accepted

**Decision:** The wizard offers three ways for the tables: automatic, write them yourself (it checks the result against `shared/schema-spec.js` and suggests fixes), or copy the ready SQL. The Node-RED flow can also be exported as JSON and imported by hand.

**Consequences:** The same tool works for quick setup and as an SQL/Node-RED exercise.

---

## 009 — One shared database, own tables per person (prefix)
**Date:** 2026-11-26 · **Status:** accepted

**Situation:** A whole class uses one Raspberry Pi and one MariaDB.

**Options:**
- One database per person — needs a DB admin for every pupil
- Shared tables for everyone — data and experiments mix
- Shared database, name prefix per person

**Decision:** Prefix from the name (`anna_mueller_events`, …), shared `plates`/`plate_points`. Node-RED reads the prefix from the tab variable `TABLE_PREFIX`; dashboard queries are built with it.

**Consequences:** Everyone works independently with one DB login. Classes set up before the prefix start with new, empty tables.

---

## 008 — Correlation finder refuses unfair comparisons
**Date:** 2026-11-25 · **Status:** accepted

**Situation:** With 12 signs × 10 bodies × 45 pairs × 5 aspects, some differences appear by chance; aftershocks inflate counts; controls lie in the 2 years before each quake.

**Decision:** Decluster (3 days, 300 km), correct p-values for many tests, cross-check on the second half of the data, and refuse comparisons for slow planets where quakes and controls see different years.

**Consequences:** Fewer "exciting" results, but honest ones. Tides (Sun + Moon) remain the physically plausible link.

**Note (2026-12-06):** "Refuse" describes `--suche` and the dashboard, which leave unfair combinations out. A single `npm run korrelation` run has always warned ("⚠ Nicht aussagekräftig") and still printed the table. The decision itself is unchanged. Since the nightly review, a comparison with no data in one group is reported as "Kein Vergleich möglich", and such combinations no longer count as tests in the correction.

---

## 007 — Solar system view with Business Charts (ECharts)
**Date:** 2026-11-25 · **Status:** accepted

**Options:**
- Built-in Grafana panels — no circular orbit view
- Own Grafana plugin — much work
- Business Charts plugin (Apache ECharts) with own drawing code

**Decision:** Business Charts + `grafana/solar-system.echarts.js`; in Grafana 13 a "View" switch toggles map / solar system (dashboard schema v2).

**Consequences:** Needs a Grafana *server* admin to install the plugin; without it only that panel stays empty.

---

## 006 — Local Docker environment instead of XAMPP
**Date:** 2026-11-19 · **Status:** accepted

**Decision:** `compose.yaml` runs MariaDB 11.8, Node-RED 5 and Grafana 13 bound to 127.0.0.1, ports changeable in `.env` (Mac: DB on 3307). The old XAMPP setup is kept only as a backup.

**Consequences:** Same environment for me and the pupils. Learning passwords in `compose.yaml` are fine because the ports are only reachable from the own PC.

---

## 005 — Setup wizard as a single executable with a browser UI
**Date:** 2026-11-19 · **Status:** accepted

**Situation:** Pupils on Windows, Linux and the Pi should not install or configure anything by hand.

**Decision:** Node.js server + HTML page, bundled with esbuild into single executables (Node SEA) for Windows x64, Linux x64/arm64 and macOS. It configures existing servers over the network; running it again is safe.

**Consequences:** One double-click for pupils. The programs must be rebuilt after changes to functions, queries or `src/planets.js`.

---

## 004 — Control events as a statistical baseline
**Date:** 2026-11-19 · **Status:** accepted

**Situation:** Planet positions are not evenly distributed, so counting quakes per sign alone proves nothing.

**Decision:** Store one control event per quake: same place, random time in the 2 years before. Compare quakes (red) with controls (grey).

**Consequences:** Double the rows and calculations. Fair only for bodies that cycle often in 2 years (the Moon).

---

## 003 — Node-RED computes the positions, not the database or Grafana
**Date:** 2026-11-19 · **Status:** accepted

**Options:**
- Compute in SQL — no astronomy library
- Compute on the fly in Grafana / an API — slow for thousands of events
- Compute once in Node-RED with astronomy-engine and store the results

**Decision:** Node-RED enriches events in batches (600 per minute) using the same code as `src/planets.js`.

**Consequences:** Dashboards are fast plain SQL. New columns mean recomputing old events.

---

## 002 — MariaDB/MySQL with spatial types
**Date:** 2026-11-19 · **Status:** accepted

**Decision:** MariaDB (already on the Pi and in class), plates as `GEOMETRY` with a spatial index so `ST_Contains` finds a quake's plate.

**Consequences:** MySQL 8+ / MariaDB required; `bind-address = 0.0.0.0` and a `'name'@'%'` user on the Pi.

---

## 001 — USGS → Node-RED → MariaDB → Grafana pipeline
**Date:** 2026-11-19 · **Status:** accepted

**Situation:** A class project that teaches APIs, flows, databases and dashboards with real data.

**Decision:** Use the free USGS feed and the tools from the course (Node-RED, MariaDB, Grafana) on a Raspberry Pi.

**Consequences:** Every part is a learning unit; the question (planets vs. quakes) is a hook, not a scientific claim.
