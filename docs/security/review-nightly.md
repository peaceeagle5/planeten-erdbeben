# Security review (nightly): Planeten & Erdbeben

Branch `nightly-review`, HEAD `14a4c1e`, reviewed 2026-12-06. Mode 2 review of the whole
project. No code was changed.

## Verdict: SECURITY BLOCKED

One HIGH finding (H1). It is a deployment risk on the shared Pi, not a bug in this repo's code,
and the fix is cheap: a warning in the wizard plus one paragraph in the docs. If Pascal confirms
every Node-RED on the Pi already has a login (`adminAuth`), H1 drops to MEDIUM and the review
counts as approved. Everything else is MEDIUM or LOW, and Pascal decides on those.

The code itself holds up well. Table prefixes are checked with a strict regex everywhere they
reach SQL. Data values always go in as `?` parameters. The setup wizard listens on 127.0.0.1
only, checks the `Host` header (which blocks DNS rebinding) and needs a random token. No secrets
are tracked in git, now or in the history.

## What was checked

| Check | Result |
|---|---|
| `make audit` | passes, but only runs `npm audit --omit=dev --audit-level=high`, so it hides M5 |
| `npm audit` (all deps) | 1 critical (`cross-spawn` 7.0.6, via eslint), 1 low (`minimatch` 11.0.9, via eslint). Both fixable with `npm audit fix` |
| Secrets in git | `git ls-files` has no `.env*`, `flow_cred.json`, keys or tokens. The git history never added a `.env` or `*cred*` file. `.gitignore` and `.dockerignore` cover them |
| SQL injection (prefix) | Safe. `normalizePrefix` (`shared/tables.js:7,23`) allows only `^[a-z][a-z0-9_]{0,23}_$`, and every builder calls it (`db.js`, `flow-builder.js:39`, `dashboard-builder.js:146`). The database name is checked with `^[A-Za-z0-9_]{1,64}$` (`db.js:12`) |
| SQL injection (data) | Safe. USGS and GitHub values are parameters (`split-usgs.js:20`, `compute-sky.js`, `plates-sql.js`) |
| Command injection | Wizard: `execFile` with a fixed URL only. Cockpit terminal: the shell is intentional (see L1) |
| Path traversal | Cockpit `workPath`/`ownFile`/`projectFile` use `path.relative`, which is correct (one gap: see L2) |
| Binding | Wizard and cockpit: 127.0.0.1. `compose.yaml`: all ports on 127.0.0.1. `app.js`: all interfaces (M4) |
| CSRF / DNS rebinding | Wizard: Host check + token header, good. Cockpit: token header but no Host check (L3) |
| XSS in the UIs | Wizard uses `textContent` and `new Option`. Cockpit escapes with `esc()`, including in the markdown renderer |
| Workflows | No `pull_request_target`, no untrusted `${{ }}` in `run:`. Permissions too broad in `release.yml` (M6) |

## Findings, ranked

### H1 (HIGH): The wizard deploys database logins into Node-RED instances that may have no login

- **Where:** `setup-wizard/lib/nodered.js:50-53` (`login()` quietly continues without a login),
  `:96-102` (the DB user and password are written into the flow), `:170` (the scan shows open
  instances as "– noch frei –"). No doc mentions `adminAuth`.
- **What could happen:** On the shared Pi (`192.168.100.133`) each pupil has their own Node-RED
  port. If one of those instances has no `adminAuth`, anyone on the class LAN can open
  `http://192.168.100.133:<port>`, drop in an `exec` node or a function node and click Deploy.
  That runs any command on the Pi as the Node-RED user. From there they can read every pupil's
  database login, change or delete data, or attack the other services on the Pi. The wizard's
  port scan even gives a list of open instances. The wizard also requires
  `functionExternalModules: true`, which makes this easier still.
- **How likely:** High in a class of curious IT trainees, *if* the instances really have no
  login. I could not check the Pi from here.
- **Fix:**
  1. Give every Node-RED on the Pi `adminAuth` (a bcrypt hash in `settings.js`). Add the steps
     to README / ERSTE-SCHRITTE ("Lehrkraft: Node-RED absichern").
  2. In the wizard: if `/auth/login` returns no `type` and the host is not `127.0.0.1` or
     `localhost`, show a clear warning ("Dieses Node-RED hat kein Passwort, jeder im Netz kann
     es steuern") and ask for a confirmation before deploying credentials. Show the same warning
     in the scan table.

### M1 (MEDIUM): The Grafana data source gets a database user that can write

- **Where:** `setup-wizard/lib/grafana.js:126-131`. The data source uses the same DB login as
  Node-RED, and `db.js:39-40` tells pupils to `GRANT ALL ON <db>.*`.
- **What could happen:** Every Grafana Editor can run raw SQL through the data source (Explore,
  or a panel query). With a write user, a pupil can run `DROP TABLE anna_events` or
  `DELETE FROM plates`. When the teacher creates one shared data source, a single pupil can wipe
  everyone's data. The per-person prefix keeps tables apart, but it is not a security wall.
- **How likely:** Medium. One curious click in Explore is enough.
- **Fix:** Give Grafana its own read-only DB user (`GRANT SELECT`). `compose.yaml` already
  ships one (`lernen`). Add separate "Grafana DB user/password" fields under "Erweitert",
  defaulting to the read-only user. Change the hint text in `db.js:40` from `GRANT ALL` to the
  grants actually needed (SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES on
  their own database).

### M2 (MEDIUM): Admin passwords travel unencrypted over the class LAN

- **Where:** `grafana.js:17` and `dashboard-builder.js:328-329` (HTTP Basic auth on every
  call), `nodered.js:56-63` (password grant), `baseUrl()` in `nodered.js:8` defaults to
  `http://`.
- **What could happen:** The teacher runs the wizard once with a Grafana **admin** account
  against `http://192.168.100.133:3000`. Basic auth is just base64, so anyone who can see that
  traffic gets the admin password. On shared Wi-Fi, or with ARP spoofing on a switched LAN
  (a standard exercise in FISI training), that is realistic. The same goes for the DB password
  sent to Grafana and Node-RED.
- **How likely:** Low to medium, but the account at stake is the most powerful one in the setup.
- **Fix:** For the teacher's one-off run, use a Grafana **service account token** with only the
  rights needed, and delete it afterwards. `grafanaAuthHeader` already supports `token`; add a
  token field to the UI. Better still, put HTTPS in front of Grafana on the Pi (Caddy or nginx
  with a self-signed certificate) and use `https://` in the wizard.

### M3 (MEDIUM): `install-pakete.ps1` runs `npm install` as Administrator

- **Where:** `proxy-windows/install-pakete.ps1:41-47` (restarts itself as admin) and `:105`,
  `:113` (`npm install` inside that admin session).
- **What could happen:** `npm install` runs the install scripts of every package in the tree.
  If any dependency is ever hijacked (this happens to npm packages regularly), its script runs
  with full admin rights on the pupil's PC. Side effect: `node_modules` ends up owned by the
  admin, and later normal `npm` runs fail.
- **How likely:** Low per run, but the damage is total, and it runs on every pupil's machine.
- **Fix:** Only `winget` needs admin rights. Do the npm part in the normal, non-elevated session:
  either a second, non-admin script, or have the `.cmd` run winget elevated and npm afterwards
  as the normal user. Use `npm ci` instead of `npm install` so the lock file is followed exactly.

### M4 (MEDIUM): `app.js` listens on every network interface, and one request can crash it

- **Where:** `app.js:58` (`server.listen(PORT)` with no host binds to all interfaces) and
  `app.js:33` (`new URL(req.url, \`http://${req.headers.host}\`)`). The same pattern is in
  `lernen/03-http-api/bonus-server.js:20,34`.
- **What could happen:** Anyone on the class LAN can reach the API. A request with a broken
  `Host` header (for example `Host: [x`) makes `new URL` throw. It throws inside the request
  handler with no `try/catch`, so the uncaught exception stops the process. One `curl` from a
  classmate kills it. I verified that `new URL` throws for such hosts (`ERR_INVALID_URL`). I did
  not run the crash against a live server (that test was blocked in this session).
- **How likely:** Medium on a class LAN. The impact is small (a teaching API, no data).
- **Fix:** Use a fixed base: `new URL(req.url, 'http://localhost')`, as the wizard and cockpit
  already do. Bind to `127.0.0.1` unless LAN access is wanted on purpose
  (`server.listen(PORT, process.env.HOST || '127.0.0.1')`). Change `bonus-server.js` too, since
  pupils copy that pattern.

### M5 (MEDIUM): The audit gate skips the code that actually ships

- **Where:** `Makefile:35` runs `npm audit --omit=dev --audit-level=high`. `package.json` lists
  `mysql2` as a **devDependency**, but `shared/sea-build.js:71-73` bundles it with esbuild into
  the released setup programs.
- **What could happen:** If `mysql2` gets a security advisory, `make audit` and CI stay green
  while the `.exe` files handed out to the class contain the vulnerable code. The current
  `cross-spawn` critical (GHSA-ghv9-86vm-4v8m and two more, Windows command injection, pulled
  in by eslint) is also hidden. Its real risk here is low, since it only runs on dev machines
  and CI with our own arguments.
- **Fix:** Move `mysql2` (and `astronomy-engine`, already there) into `dependencies`, because
  they ship. Then `--omit=dev` audits the right set. Run `npm audit fix` now; it updates
  `cross-spawn` and `minimatch`, both dev-only.

### M6 (MEDIUM): The release workflow hands a write token to the build job

- **Where:** `.github/workflows/release.yml:11-12` sets `contents: write` for the whole
  workflow. So the `build` and `windows` jobs, which run `npm ci` and the tests (third-party
  code), also get a token that can push to the repo and change releases.
  `release-docs.yml:15-16` is the same, with smaller exposure. `test.yml` has no `permissions:`
  block, so it gets the repository default.
- **What could happen:** A hijacked npm package (dev deps included) running during `npm ci`
  could use the token to swap a release binary or push a commit. Every pupil who downloads the
  setup `.exe` would then run attacker code.
- **How likely:** Low, but the impact reaches the whole class.
- **Fix:** Set `permissions: contents: read` at the top of `release.yml` and `test.yml`, and
  `contents: write` only on the `publish` job. Optional: pin actions to a commit SHA instead of
  `@v5`, and publish a `SHA256SUMS.txt` with each release so the teacher can check downloads.

### L1 (LOW): The cockpit terminal filter is a usability guard, not a security wall

- **Where:** `lern-cockpit/server.js:421` blocks `; & | < > \` $(`, then `:429-431` runs the
  line with `shell: true`. Newlines (`\n`, `\r`) are not blocked; on POSIX shells a newline
  starts a second command. On Windows `cmd`, `^` and `%VAR%` are not handled.
  `splitEnv` (`:312`) lets the line set any environment variable, including `PATH` and
  `NODE_OPTIONS`.
- **What could happen:** Only someone holding the token can send commands, and that person can
  already run anything with `node -e`. So there is no escalation today. It becomes a real hole
  only if the token ever leaks (see L3).
- **Fix:** No urgent change needed. Add `\r\n` to the regex so the filter does what its message
  says, and put a comment above `refusal()` saying it is a convenience check and the token is
  the real protection.

### L2 (LOW): The cockpit's read-only file viewer uses a blocklist

- **Where:** `lern-cockpit/server.js:546-553` (`projectFile`). It blocks `.env*`, `.git`,
  `node_modules` and `*cred*`, but allows everything else in the project folder.
- **What could happen:** With the token, these can be read: `node-red/data/.config.runtime.json`
  (holds Node-RED's credential encryption secret), `node-red/data/.config.users.json`,
  `backup/*.sql` (database dumps), `.claude/settings.local.json`, `dist/*`. These exist in
  Pascal's copy now. Paths also follow symlinks.
- **Fix:** Switch to an allowlist: only files under `lernen/`, `src/`, `shared/`, `db/`,
  `grafana/`, `node-red/functions/`, plus top-level `*.md`, `compose.yaml` and `package.json`.
  Check `fs.realpathSync(p)` against the project folder too.

### L3 (LOW): The Lern-Cockpit has no Host-header check

- **Where:** `lern-cockpit/server.js:598-613`. The wizard has this check (`setup-wizard/server.js:164`).
- **What could happen:** A web page could use DNS rebinding to talk to the cockpit. The API
  still needs the token, so it cannot do anything today. The check is cheap extra protection
  for a server that can run commands.
- **Fix:** Copy the wizard's check: reject requests whose `Host` is not `127.0.0.1:<port>` or
  `localhost:<port>`.

### L4 (LOW): The proxy script pastes typed input into an admin PowerShell command

- **Where:** `proxy-windows/proxy-setup.ps1:114-118`. `$hostName`, `$port` and `$bypassListe`
  go into a script that runs elevated (`Als-Admin`). The port is never checked.
- **What could happen:** Only the person at the keyboard types the input, and they approve the
  UAC prompt anyway, so there is no escalation. But a typo with `"` or `;` breaks the command
  or runs something unintended as admin.
- **Fix:** Check the input before use: host `^[A-Za-z0-9.-]+$`, port `^\d{1,5}$`, bypass list
  `^[A-Za-z0-9.,:*-]+$`. Stop with a clear message if it does not match.

### L5 (LOW): Learning passwords in `compose.yaml` and the wizard defaults

- **Where:** `compose.yaml:20-23,55` and `setup-wizard/ui.html:364-366` (`root-lernen`,
  `planeten-lernen`, `admin-lernen`, plus `lernen/lernen` in `docker/mariadb-init/02-lernen-user.sql`).
- **What could happen:** This is fine as long as the ports stay on `127.0.0.1`, which they do,
  and it is clearly deliberate (`tools/paket.js:11-17` allows exactly these). The risk is a
  pupil "fixing" a port problem by removing `127.0.0.1:` and putting a known root password on
  the school LAN.
- **Fix:** Add one sentence to the `compose.yaml` header: "Never remove `127.0.0.1:`, these
  passwords are public." Optional: have the wizard warn if those defaults are used against a
  host other than `127.0.0.1`.

### L6 (LOW): Runtime `TABLE_PREFIX` in Node-RED is not checked

- **Where:** `node-red/functions/split-usgs.js:8`, `pending-sql.js:5`, `compute-sky.js:7`.
  They read `env.get('TABLE_PREFIX')` and paste it into SQL without the regex check.
- **What could happen:** Only someone who can edit the flow can set it, and that person can
  already run code (see H1). In practice, a typo like `anna-` gives a confusing SQL error.
- **Fix:** At the top of each function, check it:
  `if (T && !/^[a-z][a-z0-9_]{0,23}_$/.test(T)) { node.error('TABLE_PREFIX ungültig'); return null; }`.
  This also gives pupils a better error message.

## Rules this project should keep following

- [x] Identifiers (prefix, DB name) only after the regex check; values only as `?` parameters.
- [x] Local servers on `127.0.0.1` with a random token; the wizard also checks `Host`.
- [x] `.env*`, `flow_cred.json`, `backup/`, `node-red/data/` never in git or in packages
      (packages are built from an allowlist with a password scan, `tools/paket.js`).
- [ ] Any service that is reachable on the LAN needs a login (H1).
- [ ] Grafana gets read-only database access (M1).
- [ ] Nothing runs as Administrator unless it has to (M3).
- [ ] CI tokens are read-only except in the job that publishes (M6).

## Re-review (2026-12-06, `git diff 0ade475..HEAD`, HEAD `30caaf0`)

Mode 2 re-check of the fixes. No code was changed. Uncommitted UI edits were ignored.

### Verdict: SECURITY BLOCKED, on H1 only

H1 is the only thing still blocking, and it is a deployment decision, not a code bug. It counts
as blocking until Pascal does one of two things: confirms every Node-RED on the Pi has
`adminAuth`, or accepts the risk in writing. Either way it then drops to MEDIUM, and this review
counts as **SECURITY APPROVED**. All the code fixes I checked are correct, apart from one gap
in M4 (MEDIUM, does not block).

### Checks run

| Check | Result |
|---|---|
| `make audit` | 0 vulnerabilities |
| `npm audit` (all deps, dev included) | 0 vulnerabilities (`cross-spawn` and `minimatch` updated) |
| `npm ls mysql2 --omit=dev` | `mysql2@3.26.1` is now a runtime dependency, so the audit gate covers it |
| Crash test, local `app.js` on 127.0.0.1 | `GET //[x HTTP/1.1` **still crashes the process** (see M4) |

### Status of every finding

| ID | Status | Notes |
|---|---|---|
| H1 | **open, Pascal decides** | No wizard warning and no `adminAuth` docs added yet. `nodered.js` still skips login silently when there is no auth |
| M1 | open, Pascal decides | Grafana still uses the Node-RED DB user, and the hint still says `GRANT ALL` |
| M2 | open, Pascal decides | No token field and no HTTPS. Basic auth over `http://` as before |
| M3 | open, Pascal decides | `install-pakete.ps1` still runs `npm install` as admin |
| M4 | **partly fixed** | Fixed base URL added, so a bad `Host` header no longer crashes it. But a bad request **path** still does: `new URL('//[x', 'http://localhost')` throws, and `app.js:47` has no try/catch. Verified against a local server: one request, process gone. `server.listen(PORT)` still listens on all interfaces. Same pattern in `lernen/03-http-api/bonus-server.js:20,34`. Wizard and cockpit are safe: their `handle()` has a `.catch` |
| M5 | fixed | `mysql2` moved to `dependencies`; `npm audit fix` applied |
| M6 | fixed | `release.yml`, `test.yml`, `checks.yml`: `contents: read`, write only on `publish`. `release-docs.yml` keeps write, which is fine: one job, no `npm`, it needs write to upload |
| L1 | fixed | `\r\n` added to the filter, comment explains the token is the real protection |
| L2 | fixed | Real path (symlinks followed), lower-case match, `.config*` and `backup/` blocked, 403 outside the project. Still a blocklist, so `dist/` and `.claude/` stay readable. Nothing sensitive is in them today (`.claude/settings.local.json` is gone). An allowlist would be safer, but this is optional |
| L3 | fixed | `isLocalHost()` checks `Host` against `127.0.0.1:<port>` / `localhost:<port>` before anything else |
| L4 | open, Pascal decides | Proxy script input still not checked |
| L5 | open, Pascal decides | No warning line in the `compose.yaml` header yet |
| L6 | fixed | Prefix regex in all three functions **and** in the copies inside `node-red/flow-import.json`, with tests |
| Grafana vars | fixed | Every SQL use of `minmag`, `orb` and `body` now goes through `${x:sqlstring}` (number values wrapped in `CAST(... AS DECIMAL)`). What is left of plain `$body`/`$minmag`/`$orb` is in panel titles, descriptions and `replaceVariables` (JS data, not SQL), which is safe. `allowCustomValue: false` is extra protection on top; `:sqlstring` does the real work |

### New issues from the fixes

None. The `app.js` input checks are tight (ASCII-only decimal regex, a real calendar check,
years 1600 to 2500 against the slow-loop DoS). `korrelation` now rejects unknown options. The
only gap is the one left in M4.

### Fix for M4 (about 5 lines)

```js
let url;
try { url = new URL(req.url, 'http://localhost'); }
catch { return send(res, 400, { error: 'Bad request' }); }
// ...
server.listen(PORT, process.env.HOST || '127.0.0.1', ...);
```

Do the same in `bonus-server.js`, because pupils copy that pattern.
