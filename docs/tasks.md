# Tasks – Planeten & Erdbeben

> Small, concrete, one at a time. Each task should fit in one session.
> Ask Claude: "Do task 2 from tasks.md."

## Now
- [ ] 1. Check in class that clicking a quake on the map shows the solar system for that moment
- [ ] 2. Decide where I practise the learning units: here (`meine-uebungen/`) or in `~/Projects/learning/planeten-lern-cockpit`

## Next
- [ ] 3. Move the Lern-Cockpit and the units into the separate LearningPlatform (plan: `~/Projects/learning/tasks.md`, task 2)
- [ ] 4. Correlation: try a tidal stress variable (Sun + Moon combined) instead of single Moon values
- [ ] 5. Update the presentation / handouts after the next feature (release workflow uploads them)

## Later
- [ ] Notification on strong new quakes (Node-RED → e.g. n8n or SUN webhook)
- [ ] Second data source (EMSC) for comparison
- [ ] Read-only Grafana DB user by default (`schema.sql` has it commented out)

## Housekeeping
- [ ] `PlanetenErdbebenIoT.zip` (134 MB) in the project root: still needed? (ignored by Git, but takes space)
- [ ] Remove the old XAMPP leftovers when no longer needed (`.env.xampp`, `backup/`, `node-red/data`)

## Done
- [x] Pipeline USGS → Node-RED → MariaDB → Grafana with control events
- [x] Sky panel, solar system view, "View" switch (Grafana 13)
- [x] Correlation finder (dashboard + `npm run korrelation`)
- [x] Setup wizard executables, per-person table prefix, own SQL or JSON export
- [x] Docker environment, 16 learning units + Lern-Cockpit, proxy scripts, release workflow
- [x] Project docs (`docs/`) created (2026-12-01)
