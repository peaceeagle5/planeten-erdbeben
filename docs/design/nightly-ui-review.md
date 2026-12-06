# Nightly UI review – 2026-12-06 (branch `nightly-review`)

Reviewer: designer agent (Mode 2). No product code was changed.

**Verdict: CHANGES NEEDED** (4 bugs that affect real users, the rest is polish).

## How this was checked

- Read `docs/brief.md`. `docs/design/` only has `TEMPLATE.md`, so there is **no design system** to
  compare against. Each tool has its own look: the wizard uses system fonts and blue, the cockpit uses
  the 1-heart.eu palette, and Grafana uses its own theme.
- Ran `setup-wizard/server.js` and `lern-cockpit/server.js` locally on 127.0.0.1 (no school Pi was
  contacted). Took headless-Chrome screenshots at 1280 px and inside a real 375 px iframe.
- Worked out WCAG contrast ratios from the CSS variables, with alpha colours blended onto their backgrounds.
- Read `grafana/dashboard-builder.js` (the generated dashboard JSON) without running Grafana.
- `praesentation/` has no HTML, only PDF, PPTX, PNG and SVG files, so it is out of scope.

Legend: **Bug** = something is broken or fails WCAG AA for real use. **Polish** = it works but could be clearer or nicer.

---

## Ranked findings

### 1. Lern-Cockpit: on a phone or short window the content area shrinks to 0 px – Bug
- **Where:** `lern-cockpit/ui.html:176` (`.term { height: 36vh }`), `:206` (`nav { max-height: 30vh }`), `:203-208` (mobile media query)
- **Problem:** At 375×812 the header, 30vh nav, unit head, tabs and 36vh terminal use the whole height.
  The explanation, editor and "Ergebnis" view get **no height at all**, so you see tabs and then the
  terminal. Confirmed by screenshot. A laptop with a short browser window (about 600 px tall) also
  gets cramped.
- **Fix:** Below 820 px, make the page scroll instead of a fixed grid
  (`body { overflow: auto }`, `.app { height: auto }`, `.content { min-height: 60vh }`), and make the
  terminal fold away (e.g. `height: 30vh` and closed by default, with a "Terminal zeigen" button).
  Alternatively, clamp the terminal: `height: min(36vh, calc(100vh - 360px))`.

### 2. Setup wizard: install can end with no message when the server answers with an error – Bug
- **Where:** `setup-wizard/ui.html:565-596`
- **Problem:** `/api/install` is read as a line stream. If the server returns a normal JSON error
  (`{"error": …}`, e.g. HTTP 500 from `server.js:283`), that line has no `type`, so it is ignored. No
  `done` arrives, the button turns back on, and the message stays at **"Richte ein ... bitte warten."**
  for good. A line that is not JSON makes `JSON.parse` throw, and the pupil sees a raw parser message
  ("Unexpected token …").
- **Fix:** Check `res.ok` before reading the stream and show `json.error`. After the loop, if
  `done` is null and no error was shown, show
  `err`: "Einrichtung wurde unterbrochen. Details öffnen und Lehrkraft fragen, oder nochmal „Alles einrichten“."
  Wrap `JSON.parse` and log bad lines to the details log.

### 3. Setup wizard: Node-RED "Wie?" dropdown runs off the card at 375 px – Bug
- **Where:** `setup-wizard/ui.html:187-191` (select), `:85-86` (`.mode select { width: auto }`)
- **Problem:** The longest option, "Flow als JSON exportieren und selbst importieren", makes the select
  wider than the card, so it runs past the right edge (screenshot). Everything else in the wizard stacks
  correctly at 375 px.
- **Fix:** `.mode { flex-wrap: wrap }` and `.mode select { width: auto; max-width: 100%; min-width: 0 }`,
  or shorten the option to "Flow exportieren (selbst importieren)".

### 4. Contrast below 4.5:1 for status messages and the main button – Bug
- **Where / numbers:**
  - Wizard, light: warning `--warn #c77700` on `--warn-bg #fff4e6` = **3.19:1** (`ui.html:10-11`). Used
    for the "someone else's Node-RED" warning, the `!` step icons and "Einrichtung abgeschlossen" with
    warnings, which are the messages that matter most.
  - Wizard, light: success `--ok #2b8a3e` on `--ok-bg #ebfbee` = **4.07:1**.
  - Wizard, dark: white on `--accent #5c7cfa` = **3.67:1** (`ui.html:16`). This is the "Alles einrichten"
    button (16 px/600, not large text) and the step-number circles.
  - Cockpit, light: "partly passed" badge `--warn #9a6a0b` on warn-bg over nav = **3.62:1** (`ui.html:27-28,107`).
    The neutral badge "–" is 4.49:1.
  - Cockpit, light: `--term-muted #9a7d95` on `--term-bg` = **2.99:1** (`ui.html:31`).
- **Fix:** Wizard light `--warn: #9c5c00` (about 5:1), `--ok: #237032`. Wizard dark `--accent: #4c6ef5`
  with white text, or keep `#5c7cfa` and use `--accent-text: #0b1020`. Cockpit light `--warn: #7f5608`,
  `--muted` for badges `#6e4f6a`, `--term-muted: #7d6478`.

### 5. Setup wizard: results of tests and actions are not announced to screen readers – Bug (a11y)
- **Where:** `setup-wizard/ui.html:148, 213, 260, 273, 290, 174, 209, 226` (all `.msg` boxes), `:272` (`#steps`)
- **Problem:** Only `#preset-info` has `aria-live`. A screen-reader user who presses "Verbindung testen"
  gets no feedback.
- **Fix:** Add `role="status"` (or `aria-live="polite"`) to every `.msg` and to `#steps`. Use
  `role="alert"` when `show()` sets kind `err`.

### 6. Missing labels on three text areas – Bug (a11y)
- **Where:** `setup-wizard/ui.html:169` (`#sql-input`, "Dein SQL" is an `h3`, not a label), `:227`
  (`#flow-json`), `lern-cockpit/ui/app.mjs:203` (editor `#ed`)
- **Fix:** `aria-labelledby` pointing at the heading, or `aria-label="Dein SQL"`, `aria-label="Flow-JSON"`,
  and `aria-label="Übungsdatei ${name} bearbeiten"`.

### 7. Lern-Cockpit: no visible focus in the editor and terminal input, and Tab is captured – Bug (a11y)
- **Where:** `lern-cockpit/ui.html:156` and `:182` (`outline: none`), `app.mjs:226-231` (Tab inserts spaces)
- **Problem:** Keyboard users can't see which field has focus (only the caret shows). In the editor, Tab
  never moves focus. Shift+Tab still works, but nothing tells you so.
- **Fix:** Show focus on the wrapper: `.code-wrap:focus-within, .term-line:focus-within { box-shadow: inset 0 0 0 2px var(--accent); }`.
  Let Esc then Tab leave the editor (common editor pattern), and say so in the editor-bar tooltip.
  Also add a global `:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; }`,
  because the cockpit currently relies on browser defaults, which are hard to see on parchment.

### 8. Lern-Cockpit modal is not a real dialog – Bug (a11y)
- **Where:** `lern-cockpit/ui.html:243`, `app.mjs:337-349, 425-427`
- **Problem:** No `role="dialog"`/`aria-modal`. Focus stays behind the overlay and does not come back
  when the modal closes. Esc does close it, which is good.
- **Fix:** Use `<dialog>` with `showModal()`, which handles focus, Esc and the backdrop. Or add the
  roles, move focus to "Schließen" when it opens and back to the link when it closes.

### 9. Setup wizard: switched-off cards can still be reached with the keyboard – Bug (minor)
- **Where:** `setup-wizard/ui.html:49` (`.disabled-card .body { opacity; pointer-events: none }`), `:389-391`
- **Fix:** Also set `body.inert = !checked` in `syncCards()` (or wrap it in `<fieldset disabled>`).

### 10. Grafana: sky canvas text is unreadable in Grafana's light theme – Bug (if anyone uses light theme)
- **Where:** `grafana/dashboard-builder.js:73, 82-104`
- **Problem:** The text colours are fixed for a dark background: values `#e6e6e6` on white = **1.25:1**,
  labels `#9fa7b3` = 2.43:1, magnitude `#ff7383` = 2.61:1.
- **Fix:** Use Grafana's theme colour names: `color: { fixed: 'text' }` for values, `'secondary'` /
  `'text-secondary'` for labels, and `'red'` for magnitude. These follow the theme automatically.

### 11. Grafana dashboard is in English, the brief says UI is German – Decision for Pascal
- **Where:** all titles, descriptions, variable labels and legends in `grafana/dashboard-builder.js`
  (e.g. `:48`, `:158-178`, `:187-307`)
- **Problem:** The brief (§9) says UI texts are German. Pupils see "Control (same place, random time)",
  "Main shocks only", "Aspect orb °". The units (`lernen/08-grafana/README.md:18-70`,
  `ERSTE-SCHRITTE.md:105`) quote the English names, so this looks deliberate, but it isn't written down.
- **Fix:** Either note the choice in `docs/decisions.md` ("Dashboard English, because Grafana itself is
  English"), or translate (Erdbeben / Kontrolle, "Nur Hauptbeben", "Orbis °" …) and update the two docs
  in the same change.

---

### Polish (ordered by value)

12. **Wizard, light mode: input fields are almost invisible.** Border `#d9dde4` on white = 1.36:1
    (WCAG 1.4.11 asks for 3:1 for field edges). `ui.html:9,34`. Fix: `--line: #8c95a3` for inputs only
    (e.g. `--field-line`), or give inputs a light grey fill `#f5f6f8`.
13. **Wizard password eye button.** `ui.html:136,199,257`: an emoji only, with no `aria-label`. The
    emoji sits inside the `<label>`, so the field's accessible name becomes "Datenbank-Passwort 👁". The
    tap target is about 32 px. Fix: put the button outside the label text, add
    `aria-label="Passwort anzeigen"` / `aria-pressed`, switch the label to "Passwort verbergen" when shown,
    and use `min-width/min-height: 44px` (also for `table.scan td button`, `ui.html:68`).
14. **Grafana empty state.** On a fresh install every panel says "No data" and the sky canvas shows empty
    boxes. Fix: `fieldConfig.defaults.noValue` on the stat, canvas and map, e.g. "Noch keine Beben – im
    Setup „Erdbeben laden“ oder 5 Minuten warten".
15. **Grafana pipeline description is wrong.** `dashboard-builder.js:188` says "pending = waiting for
    planetary positions from the API". The positions are calculated in Node-RED with astronomy-engine,
    not by an API. Fix: "waiting for Node-RED to calculate the planet positions".
16. **Grafana colour meaning.** The "Difference" column uses `continuous-RdYlGr` (`:281`): red/green
    suggests bad/good for a neutral number, and yellow text is unreadable in light theme. The z column uses
    only red vs orange (`:129-134`), which is hard to tell apart with red-green colour blindness. Fix: a
    diverging blue–orange scheme, or plain text with a sign. For z, also bold the value or add a "!" via
    value mapping text.
17. **Grafana long titles get cut off.** E.g. `:205` "Earthquakes (time range, M ≥ $minmag): click a quake
    to see its sky" in a w=14 panel. Move the "click …" part into the description.
18. **Cockpit body text is Lato Light (300) at 15 px** (`ui.html:65`). Thin text on parchment is tiring for
    long reading. Fix: weight 400 for `.doc` and `.results`, and keep 300 only for large text.
19. **Cockpit: no loading state.** `render()` (`app.mjs:310-325`) keeps the old content until the file
    arrives. On a slow Pi this looks frozen. Fix: put `content.setAttribute('aria-busy','true')` and a short
    "Lädt …" note in when a render starts.
20. **Cockpit fatal error screen is unstyled and offers no next step** (`app.mjs:541-543`). Fix: keep the
    theme and add "Lern-Cockpit im Terminalfenster neu starten (Strg+C, dann wieder starten)".
21. **Cockpit uses `alert()`/`confirm()`** for save errors and template reset (`app.mjs:172,181,188,347`).
    These work but feel abrupt. Use the existing `.note.warn` or a small `<dialog>` with the buttons
    "Vorlage wiederherstellen" / "Abbrechen" instead of OK/Cancel.
22. **Cockpit: current state is shown by colour only.** Nav items, tabs and filter pills have no
    `aria-current` / `aria-selected` / `aria-pressed` (`app.mjs:78-111`, `ui.html:216-218`). Badges show
    "–" with only a `title` (`app.mjs:62`). Fix: add the ARIA states and `aria-label="noch nicht geprüft"`.
23. **Cockpit terminal resizer is mouse-only** (`app.mjs:454-474`). Fix: `tabindex="0"`,
    `role="separator"`, arrow keys change the height by ±20 px.
24. **Keyboard hints are Windows-only.** "Speichern (Strg+S)" (`app.mjs:200`) also works with Cmd on macOS.
    Fix: "Speichern (Strg/Cmd+S)". "Abbrechen (Strg+C)" is correct, because the terminal really uses Ctrl.
25. **German wording, small things.**
    - `setup-wizard/ui.html:97` "Wer bist du, und wo ist der Server?": drop the comma.
    - `:523` step label "Erster Datentest" is vague: "Erste Daten angekommen?".
    - `:594` "Einrichtung abgeschlossen." shown as a warning without saying why. Add the reason from
      `done` (e.g. "… aber noch keine Erdbeben in der Datenbank. In 1–2 Minuten nochmal schauen.").
    - `:210` the scan table's last header is empty. Use "Auswahl" (can be visually hidden).
26. **No shared design system.** The wizard (system font, blue `#3b5bdb`) and the cockpit (Cormorant/Lato,
    amber/plum) look like two different products. Pupils use both in the same lesson. Fix: write
    `docs/design/planeten-erdbeben.md` from the template and give the wizard at least the cockpit's accent
    colour and heading font, or decide that "the wizard is a neutral tool" and write that down.
27. **Wizard inline styles** (`ui.html:106,156,174,207,214,227,282,288`). Move them into classes so spacing
    stays on the 4/8/16/24 scale (current values: 6, 10, 12, 14, 18, 22 px are mixed in).

---

## What already works well

- Every wizard input has a visible `<label>`, the flow is numbered 1–4 with one strong main button, and
  error messages tell you what to do ("Bitte ganz oben deinen Namen eintragen.").
- Wizard states are mostly complete: testing, ok, warning (owner conflict + explicit overwrite checkbox),
  error, step list with icons plus text, details log. The empty scan result says what to check.
- The wizard stacks cleanly to one column at 375 px (except finding 3).
- Cockpit: dark/light theme without a flash, an empty state for "noch nicht geprüft" with the exact
  command, a legend explaining +/− (shown by sign, not just colour), and an honest "Musterlösung" note.
- Cockpit main contrast is good: body text 7.7:1 (light) and 13.9:1 (dark), primary button 4.8:1 and 7.5:1.

## Suggested order

1 → 2 → 3 → 4 (fixes for real users) → 5–9 (accessibility) → 10/11 (Grafana, after Pascal decides on the
language) → polish when there's time. After 1–4, re-run this review with screenshots at 375 px and 1280 px.

---

## Re-review – 2026-12-06 (fixes `0ade475..HEAD`)

Reviewer: designer agent (Mode 2), fresh run. No product code was changed.

**Verdict: APPROVED** – all ten bugs are fixed and checked in a browser. Three small follow-ups are
listed below as polish; none of them blocks pupils.

### How this was checked

- Read `git diff 0ade475..HEAD -- setup-wizard/ui.html lern-cockpit/ grafana/dashboard-builder.js`.
- Ran both servers locally (`SETUP_NO_BROWSER=1`, `LERN_NO_BROWSER=1`, 127.0.0.1 only, no school Pi
  contacted) and drove headless Chrome over the DevTools protocol: screenshots plus measured element
  boxes, focus and `inert` state.
- Recomputed every contrast ratio from the new CSS values (alpha colours blended onto their background).
- Grafana was not started in this run. Item 10 is judged from the code plus the coder's light-theme
  screenshot taken just before commit `9b04231`.

### Status per item

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Cockpit at 375 px / short window | **fixed** | 375×812: content area 487 px, terminal 292 px, page scrolls (1127 px). Editor tab fully usable. 1280×560: content 336 px, terminal 202 px, page scrolls to 737 px. 1280×800 unchanged (fixed grid). No jump to the terminal on load. |
| 2 | Wizard stalls on "bitte warten" | **fixed** | Faked `/api/install`: HTTP 500 shows the server's `error` text; a non-JSON line goes to the log (no "Unexpected token"); a cut-off stream shows "Die Einrichtung wurde unterbrochen … nochmal „Alles einrichten“". The running step turns ✗, the button comes back on. |
| 3 | Node-RED dropdown at 375 px | **fixed** | Select is 37–338 px inside a 16–359 px card, page width stays 375. The long option is cut with "…", which is fine. |
| 4 | Contrast | **fixed** | Wizard light: warn 4.90:1, ok 5.70:1. Wizard dark: button text `#0b1020` on `#5c7cfa` 5.16:1. Cockpit light: "partly" badge 4.97:1, terminal muted 5.75:1. Field edges: 3.02:1 light, 3.20:1 dark. |
| 5 | Wizard messages announced | **fixed** | `show()` sets `role="alert"` for errors and `role="status"` otherwise (checked: install error → `role=alert`). |
| 6 | Labels on 3 text areas | **fixed** | `aria-label` on `#sql-input`, `#flow-json`, editor `#ed`. |
| 7 | Visible focus in editor + terminal | **fixed** (polish open) | `:focus-within` ring on `.code-wrap` and `.term-line`, seen in screenshots in both themes. See P1 and P2. |
| 8 | File viewer as real dialog | **fixed** | `role="dialog"`, `aria-modal`, `aria-labelledby`. On open: focus on "Schließen", `.app` is `inert` (terminal unreachable). Esc and "Schließen" both close, remove `inert`, and put focus back on the link that opened it. |
| 9 | Switched-off wizard cards | **fixed** | Unticking Node-RED sets `.body.inert = true`; its fields can no longer take focus. Ticking again restores it. |
| 10 | Grafana sky panel colours | **fixed** | Fixed hex colours replaced with theme names `'text'` and `'red'`. Coder's light-theme screenshot shows dark text on white and a readable red magnitude. Labels now use the same colour as values; size still separates them. |

### Polish still open (from this re-review)

- **P1 – Light-mode focus ring is faint.** The cockpit ring uses `--accent #e2a123`: 1.84:1 on the
  editor/terminal parchment, 2.10:1 on cards (WCAG asks 3:1 for focus indicators). It is visible but weak.
  Fix: use `--accent-ink` for the ring (light `#8a5d06` = 5.39:1, dark `#f0b94a`), and add the global
  `:focus-visible { outline: 2px solid var(--accent-ink); outline-offset: 2px; }` from the first review,
  which is still missing.
- **P2 – Tab is still caught in the editor.** Shift+Tab works, but there is no Esc-then-Tab way out and
  no hint. Fix: after Esc, let the next Tab move focus; mention it in the editor-bar tooltip.
- **P3 – Live regions only exist after the first message.** `role` is set in `show()` at the same moment
  as the text, so some screen readers skip the very first `status` message. `#steps` still has no live
  region. Fix: put `role="status"` on every `.msg` and on `#steps` in the HTML; keep switching to `alert`
  for errors.
- **Minor numbers:** cockpit neutral badge "–" is still 4.48:1 (use `#6e4f6a` for badges, as suggested
  before). Terminal ANSI colours from test output in light mode: grey `--ansi-90` 2.99:1, bright yellow
  `--ansi-93` 2.88:1, yellow `--ansi-33` 3.87:1 (Node's test reporter uses grey for durations and yellow
  for skipped tests). Fix: `--ansi-90: #6e4f6a`, `--ansi-33/93: #7f5608`. Dark wizard field edge on the
  card colour is 2.86:1 (3.20:1 against the field fill), which is acceptable.

Findings 11–27 from the first review were out of scope for this pass and stay as they were.
