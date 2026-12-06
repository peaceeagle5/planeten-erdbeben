# Diagrams – Planeten & Erdbeben

> Source of truth for the design, taken from the code on 2026-12-01.
> Renders on GitHub and in VS Code (Markdown Preview Mermaid Support).
> Update a diagram in the same commit as the code change it describes.

---

## 1. Overview (big picture)

```mermaid
flowchart LR
    usgs["USGS<br/>earthquake feed + catalog"]
    gh["GitHub<br/>tectonic plates PB2002"]

    subgraph server["Raspberry Pi or Docker (compose.yaml)"]
        nr["Node-RED<br/>tab 'Planeten & Erdbeben'<br/>astronomy-engine"]
        db[("MariaDB<br/>planeten_erdbeben")]
        gf["Grafana<br/>dashboard per person"]
    end

    wizard["Setup wizard<br/>(executable, browser UI)"]
    tools["npm run korrelation<br/>app.js /api/sky"]
    pupil([Pupil / me])

    usgs -->|every 5 min, backfill| nr
    gh -->|start + weekly| nr
    nr -->|INSERT events, positions, aspects, plates| db
    gf -->|SQL queries| db
    pupil -->|browser| gf
    pupil -->|runs once| wizard
    wizard -->|create tables| db
    wizard -->|install node + tab| nr
    wizard -->|data source + dashboard + plugin| gf
    tools -->|read| db
```

---

## 2. Repository parts

```mermaid
flowchart TB
    subgraph core["Calculation (single source)"]
        planets["src/planets.js"]
        corr["src/correlation.js"]
    end
    subgraph build["Builders"]
        flowb["node-red/flow-builder.js<br/>+ functions/*.js"]
        dashb["grafana/dashboard-builder.js<br/>+ queries.sql"]
        tables["shared/tables.js<br/>+ schema-spec.js"]
    end
    subgraph apps["Programs"]
        wiz["setup-wizard/"]
        cockpit["lern-cockpit/"]
        kor["tools/korrelation.js"]
    end
    learn["lernen/ (16 units)<br/>→ meine-uebungen/ (own answers)"]

    planets -->|copied into the flow| flowb
    flowb --> wiz
    dashb --> wiz
    tables --> wiz
    corr --> kor
    corr -->|logic also in queries| dashb
    learn --> cockpit
```

---

## 3. Data model (MariaDB)

`events`, `body_positions` and `aspects` exist once per person with a name prefix
(`anna_mueller_events` …). `plates` and `plate_points` are shared. All times UTC.

```mermaid
erDiagram
    EVENTS ||--o{ BODY_POSITIONS : "sky at that moment"
    EVENTS ||--o{ ASPECTS : "angles between bodies"
    EVENTS |o--o| EVENTS : "control paired_with quake"
    PLATES ||--o{ PLATE_POINTS : "outline points"
    PLATES ||..o{ EVENTS : "ST_Contains (query only)"

    EVENTS {
        int id PK
        enum kind "earthquake | control"
        varchar source_id UK "USGS id or ctrl-id"
        varchar paired_with "controls: quake source_id"
        datetime time_utc
        double latitude
        double longitude
        double depth_km
        double magnitude
        varchar place
        double moon_phase_deg
        tinyint sky_computed "0 = still to do"
    }
    BODY_POSITIONS {
        int event_id PK, FK
        varchar body PK "Sun, Moon, Mercury..Pluto"
        double ra_hours
        double dec_deg
        double distance_au
        double azimuth_deg
        double altitude_deg
        tinyint above_horizon
        double ecl_lon_deg
        varchar zodiac_sign
        varchar constellation
        tinyint retrograde
        double helio_lon_deg "seen from the Sun"
        double helio_dist_au
    }
    ASPECTS {
        int event_id PK, FK
        varchar body_a PK
        varchar body_b PK
        varchar aspect PK "orb up to 8 deg"
        double separation_deg
        double orb_deg
    }
    PLATES {
        varchar code PK "PA = Pacific"
        varchar name
        geometry geom "MULTIPOLYGON lon/lat"
    }
    PLATE_POINTS {
        varchar code PK
        smallint part PK
        smallint seq PK
        double latitude
        double longitude
    }
```

---

## 4. Main flow: ingest and enrich (Node-RED)

```mermaid
sequenceDiagram
    participant T5 as Timer (every 5 min)
    participant U as USGS feed
    participant NR as Node-RED functions
    participant DB as MariaDB
    participant T1 as Timer (every minute)
    participant G as Grafana

    T5->>U: GET M4.5+ quakes, last day
    U-->>NR: GeoJSON
    NR->>NR: split-usgs: one quake + one control event<br/>(same place, random time in 2 years before)
    NR->>DB: INSERT IGNORE events (duplicates skipped by source_id)
    T1->>DB: pending-sql: up to 600 events with sky_computed = 0
    DB-->>NR: events
    NR->>NR: compute-sky: positions + aspects (20 per second)
    NR->>DB: INSERT body_positions, aspects, set sky_computed = 1
    Note over NR,DB: failures stay at 0 and are retried next minute
    G->>DB: panel queries (with the person's prefix)
    DB-->>G: map, sky panel, solar system, correlation finder
```

---

## 5. Setup wizard flow

```mermaid
sequenceDiagram
    actor P as Pupil
    participant W as Setup wizard (browser)
    participant DB as MariaDB
    participant NR as Node-RED
    participant G as Grafana

    P->>W: name, server IP, Node-RED port, logins
    W->>W: table prefix from name (anna_mueller_)
    P->>W: "Verbindung testen" per part
    P->>W: "Alles einrichten"
    W->>DB: create database + missing tables (or check own SQL)
    W->>NR: install node-red-node-mysql, add/update own tab
    alt tab belongs to someone else
        W-->>P: stop until "Trotzdem überschreiben"
    end
    W->>G: data source (admins) + own dashboard + Business Charts
    W->>DB: wait for first quakes with positions
    W-->>P: done, optional backfill of older years
```

---

## 6. States

### Event (one row in `events`)

```mermaid
stateDiagram-v2
    [*] --> fetched: from USGS (quake) or generated (control)
    fetched --> pending: stored, sky_computed = 0
    pending --> computed: all positions + aspects written, sky_computed = 1
    pending --> pending: calculation or write failed, retried next minute
    computed --> pending: wizard rerun (new columns, or marked done without positions)
    computed --> [*]
```

### Correlation finder: is a difference real?

```mermaid
stateDiagram-v2
    [*] --> compare: quakes vs. controls per bin
    compare --> warned: slow planet, controls see other years (single run warns, --suche skips)
    compare --> declustered: drop aftershocks (3 days, 300 km)
    declustered --> tested: p-values corrected for many tests
    tested --> chance: not significant
    tested --> candidate: significant
    candidate --> confirmed: holds on second half of the data
    candidate --> chance: fails on second half
```
