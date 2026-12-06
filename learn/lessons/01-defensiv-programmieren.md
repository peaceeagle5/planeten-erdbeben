# Lektion 01: Defensiv programmieren – drei echte Fehler aus der Nacht-Review

> Stand: Branch `nightly-review`, Commits `5da20a9`, `be0f349`, `c2156af`, `9b04231`, `4701582`
> (Dezember 2026). Wenn sich `app.js` oder `node-red/functions/compute-sky.js` ändern,
> diese Lektion prüfen.

## Ziel

Nach dieser Lektion kannst du:
- erklären, warum **ein** kaputter Request einen ganzen Node-Server stoppen kann, und es verhindern
- Eingaben (Zahlen, Datum) **streng** prüfen und die typischen Fallen von JavaScript nennen
- ein `UPDATE` mit Bedingung schreiben, damit ein Programm nur dann „fertig“ meldet, wenn die Daten wirklich gespeichert sind

## Das Konzept

**Defensiv programmieren** heißt: Ich gehe davon aus, dass von außen auch Unsinn kommt –
Tippfehler, kaputte Anfragen, abgebrochene Schreibvorgänge. Mein Programm soll dann
eine klare Fehlermeldung geben und weiterlaufen, statt abzustürzen oder still etwas
Falsches zu tun.

Vergleich aus dem Alltag: Eine Apotheke. Wer ein unleserliches Rezept abgibt, bekommt
die Antwort „Das kann ich nicht lesen“. Die Apotheke schließt deswegen nicht für alle
anderen Kunden (Fehler 1). Sie rät auch nicht, was gemeint war, und gibt einfach
irgendein Medikament heraus (Fehler 2). Und auf der Liste steht „ausgegeben“ erst,
wenn das Medikament wirklich über den Tresen gegangen ist (Fehler 3).

```
  Anfrage von außen
        │
        ▼
 ┌──────────────┐  kaputt?   ┌───────────────────────────┐
 │ 1. Annehmen  │ ─────────► │ 400 „Bad request“         │  Server läuft weiter
 └──────┬───────┘            └───────────────────────────┘
        ▼
 ┌──────────────┐  Unsinn?   ┌───────────────────────────┐
 │ 2. Prüfen    │ ─────────► │ 400 „Invalid lat …“       │  nicht raten, ablehnen
 └──────┬───────┘            └───────────────────────────┘
        ▼
 ┌──────────────┐  Schreiben ┌───────────────────────────┐
 │ 3. Speichern │ ─────────► │ „fertig“ nur, wenn die    │  sonst später nochmal
 └──────────────┘  geklappt? │ Daten wirklich da sind    │
                             └───────────────────────────┘
```

## In unserem Code

### Fehler 1: Eine Anfrage stoppt den ganzen Server

Datei: `app.js` (die Planeten-API, `node app.js`). Vorher:

```js
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  // ...
```

`new URL()` baut aus Pfad und Basis eine Adresse. Ist eins davon kaputt, **wirft** es
einen Fehler (`TypeError: Invalid URL`, Code `ERR_INVALID_URL`). Den `Host`-Header
schickt der Client – also kann jeder Mitschüler im Netz `Host: [kaputt` senden.

Warum ist das so schlimm? In Node.js läuft **ein** Prozess für **alle** Anfragen.
Ein Fehler, den niemand fängt, beendet den ganzen Prozess. Nachgestellt mit einem
Mini-Server in genau dieser Form:

```bash
curl -s http://localhost:3999/api        # -> ok /api
printf 'GET /api HTTP/1.1\r\nHost: [kaputt\r\nConnection: close\r\n\r\n' | nc localhost 3999
curl -s http://localhost:3999/api        # -> keine Antwort mehr: der Server ist weg
```

Im Log steht dann `TypeError: Invalid URL ... code: 'ERR_INVALID_URL'`.

Der erste Fix (`5da20a9`) nahm eine **feste Basis** statt des Host-Headers. Die
Re-Review (`docs/security/review-nightly.md`, Punkt M4) hat aber gezeigt: auch ein
kaputter **Pfad** wie `//[x` lässt `new URL()` werfen. Darum jetzt (`9b04231`):

```js
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    return send(res, 400, { error: 'Bad request path' });
  }
```

Schritt für Schritt:
1. Feste Basis `http://localhost`: der Header vom Client spielt keine Rolle mehr.
2. `try/catch` um die Stelle, die werfen kann.
3. Im Fehlerfall: Antwort `400 Bad Request` an **diesen einen** Client. Alle anderen merken nichts.

Geprüft: `GET //[x` liefert jetzt `HTTP/1.1 400 Bad Request`, und `/health` antwortet danach weiter mit `{"status":"ok"}`.

Lehre nebenbei: Der erste Fix war nur halb. Darum wird nach jedem Fix **nochmal
geprüft** (Re-Review) – mit genau dem Angriff, nicht nur mit dem Fall aus dem Bericht.

### Fehler 2: Eingaben, die „irgendwie“ durchgehen

Ebenfalls `app.js`, die Funktionen `parseNumber` und `parseDate`. Die QA hat
(`docs/qa/nightly-qa.md`) diese Anfragen geschickt – alle bekamen `200 OK`:

| Anfrage | Was der Server daraus machte |
|---|---|
| `?lat=%20` (ein Leerzeichen) | Breitengrad 0 – der Äquator |
| `?lat=0x10` | Breitengrad 16 |
| `?date=2026-02-30` | 2. März 2026 |
| `?date=12345` | das Jahr 12345 – die Rechnung lief minutenlang, der Server hing |

Die Ursache sind Eigenheiten von JavaScript. Mit Node ausprobiert:

```js
Number('')        // 0      leer wird zu 0!
Number('   ')     // 0      Leerzeichen auch
Number('0x10')    // 16     Hexadezimal wird erkannt
Number('1e3')     // 1000   wissenschaftliche Schreibweise
Number('4,5')     // NaN    deutsches Komma geht NICHT
parseFloat('52abc') // 52   liest einfach bis zum ersten Fehler
new Date('2026-02-30').toISOString() // '2026-03-02T00:00:00.000Z' – rechnet still weiter
```

Vorher stand in `parseNumber` nur: „ist es leer? ist `Number(value)` endlich und im
Bereich?“ – und `'   '` und `'0x10'` bestehen das. Nachher:

```js
const DECIMAL_RE = /^[+-]?\d+(\.\d+)?$/; // plain decimal numbers only: no "0x10", no "1e3", no blanks

function parseNumber(value, name, min, max) {
  const text = value === null ? '' : value.trim();
  if (text === '') throw new Error(`Missing parameter: ${name}`);
  const n = Number(text);
  if (!DECIMAL_RE.test(text) || n < min || n > max) {
    throw new Error(`Invalid ${name}: must be a number between ${min} and ${max}`);
  }
  return n;
}
```

Die Idee heißt **Whitelist**: Wir beschreiben genau, was erlaubt ist (Vorzeichen,
Ziffern, optional Punkt und Ziffern), und lehnen alles andere ab. Das ist sicherer
als eine Blacklist („kein `0x`, kein `e`, …“), denn bei einer Blacklist vergisst man
immer einen Fall.

Beim Datum (`parseDate`) gibt es zwei neue Prüfungen:

```js
  // new Date() quietly turns 2026-02-30 into March 2: check that the calendar day really exists
  const realDay = m && new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day && month >= 1 && month <= 12;
  ...
  if (year < MIN_YEAR || year > MAX_YEAR) throw new Error(`Invalid date: the year must be between ...`);
```

1. **Gegenprobe:** Wir bauen das Datum aus Jahr/Monat/Tag und schauen, ob derselbe Tag
   herauskommt. Aus dem 30. Februar wird der 2. März – Tag 2 ist nicht 30, also ungültig.
2. **Grenzen:** Nur Jahre 1600–2500 (`MIN_YEAR`, `MAX_YEAR`). Weit weg von heute werden die
   Astronomie-Suchschleifen sehr langsam. Grenzen schützen hier also auch vor einem
   „Denial of Service“ durch einen Tippfehler.

**Das deutsche Komma:** Die API lehnt `4,5` ab (in URLs ist der Punkt üblich). Das
Kommandozeilen-Tool `tools/korrelation.js` dagegen wird von Menschen bedient, darum
erlaubt es `--minmag 4,5`:

```js
const mag = String(o.minmag).trim().replace(',', '.'); // deutsches Komma erlauben: 4,5
```

Beides ist eine bewusste Entscheidung: Wer ist der Nutzer, was tippt er wirklich?

**Vergleich mit Python** (für die Übungen) – jede Sprache hat ihre eigenen Fallen:

| Eingabe | JavaScript `Number(...)` | Python `float(...)` |
|---|---|---|
| `''` | 0 | `ValueError` |
| `' 7 '` | 7 | 7.0 |
| `'0x10'` | 16 | `ValueError` |
| `'1e3'` | 1000 | 1000.0 |
| `'nan'` | NaN | nan |
| `'1_000'` | NaN | 1000.0 |
| `'4,5'` | NaN | `ValueError` |

Und: Pythons `date.fromisoformat('2026-02-30')` wirft `ValueError: day is out of range
for month` – hier ist Python strenger als JavaScript.

### Fehler 3: „Fertig“ gemeldet, obwohl das Speichern fehlschlug

Datei: `node-red/functions/compute-sky.js`. Node-RED holt neue Beben aus der Datenbank
(`sky_computed = 0`), berechnet die Planetenpositionen und schickt mehrere SQL-Nachrichten
an den MySQL-Knoten:

```
 compute-sky ──► Nachricht 1: REPLACE INTO body_positions ...   (die Positionen)
             ──► Nachricht 2: REPLACE INTO aspects ...          (optional)
             ──► Nachricht 3: UPDATE events SET sky_computed = 1 (als fertig markieren)
```

Der MySQL-Knoten führt **jede Nachricht einzeln** aus – es gibt keine gemeinsame
Transaktion. Vorher war Nachricht 3:

```js
msgs.push({ topic: `UPDATE ${T}events SET moon_phase_deg = ?, sky_computed = 1 WHERE id = ?`, payload: [sky.moonPhaseDeg, ev.id] });
```

Schlägt Nachricht 1 fehl (Spalte fehlt, Verbindung kurz weg …), läuft Nachricht 3
trotzdem. Das Beben steht dann auf „fertig“, hat aber keine Positionen – und wird **nie
wieder** berechnet, denn abgeholt wird nur `sky_computed = 0`. Ein stiller Fehler.

Nachher (`c2156af`):

```js
msgs.push({
  topic: `UPDATE ${T}events SET moon_phase_deg = ?, sky_computed = 1 WHERE id = ? ` +
    `AND (SELECT COUNT(*) FROM ${T}body_positions WHERE event_id = ?) >= ?`,
  payload: [sky.moonPhaseDeg, ev.id, ev.id, sky.bodies.length],
});
```

Schritt für Schritt:
1. Das `UPDATE` hat jetzt eine **Bedingung**: Es zählt die gespeicherten Positionen.
2. Sind es weniger als Himmelskörper berechnet wurden, passt das `WHERE` auf keine Zeile.
   Das `UPDATE` ändert **nichts** – und das ist kein Fehler, nur „0 rows affected“.
3. Das Beben bleibt auf `sky_computed = 0` und wird beim nächsten Abholen neu berechnet.
4. Weil die Positionen mit `REPLACE` geschrieben werden, schadet doppeltes Berechnen nicht
   (**idempotent**: zweimal ausführen = gleiches Ergebnis wie einmal).
5. Alle Werte gehen über `?`-Platzhalter. Nur der Tabellen-Präfix `T` steht im SQL-Text,
   und der wird oben in derselben Datei mit einem regulären Ausdruck geprüft.

Und die Beben, die schon falsch auf „fertig“ stehen? Der Setup-Assistent repariert sie
(`setup-wizard/lib/db.js`, `requeueWithoutHelio`): Er setzt jedes Beben zurück auf 0,
für das es **keine** Position gibt (`NOT EXISTS (SELECT 1 FROM body_positions ...)`).
Beide SQL-Texte sind getestet: `node-red/functions.test.js` und `setup-wizard/lib/db.test.js`.

## Warum so?

Für diese drei Fixes gibt es kein eigenes Dokument in `docs/decisions/`. Die Gründe stehen
in den Review-Berichten (`docs/qa/nightly-qa.md`, `docs/security/review-nightly.md`) und
in den Commits. Zusammengefasst:

| Problem | Gewählt | Alternativen und warum nicht |
|---|---|---|
| Absturz durch `new URL` | `try/catch` genau um die Stelle, Antwort 400 | **Neustart-Automatik** (Docker `restart: always`, pm2): der Server wäre trotzdem kurz weg und jeder könnte ihn immer wieder umwerfen. **`process.on('uncaughtException')`**: fängt alles irgendwo, danach ist der Zustand des Programms unklar – Node rät selbst davon ab, danach weiterzumachen. |
| Zahlen prüfen | Whitelist per regulärem Ausdruck, dann `Number` | `parseFloat`: liest `52abc` als 52. Nur `Number` + `isFinite`: lässt `''`-artige Eingaben, `0x10`, `1e3` durch. |
| Datum prüfen | Format-Regex + Gegenprobe + Jahresgrenzen | Eine Datums-Bibliothek: eine neue Abhängigkeit nur für eine Prüfung – für dieses Lernprojekt zu viel. |
| „Fertig“ trotz Fehler | `UPDATE` mit Bedingung + Reparatur im Assistenten | **Transaktion** über alle drei Befehle: der Node-RED-MySQL-Knoten schickt jede Nachricht einzeln, eine Transaktion über mehrere Nachrichten geht dort nicht sauber. **Gespeicherte Prozedur** in der DB: mehr Teile zu warten, schwerer zu verstehen für die Klasse. Die Bedingung im `UPDATE` ist eine Zeile, und das System heilt sich selbst. |

Gemeinsame Regel: **Lieber laut ablehnen als still etwas Falsches tun.** Ein klarer
400-Fehler oder ein „nochmal versuchen“ ist ehrlich. Ein Äquator statt einer leeren
Eingabe oder ein „fertig“ ohne Daten fällt erst Wochen später auf – in falschen Statistiken.

## Probier es aus

Starte im Projektordner `make learn`. Die Übungen liegen in
`learn/exercises/01-defensiv-programmieren/` – öffne `exercise.py`.
Die Übungen sind in **Python** (dieselben Ideen wie im JavaScript-Code oben).

1. **(leicht) `antwort(pfad)`** – Ein Mini-Server. Pythons `urlsplit("//[x")` wirft
   einen `ValueError`, genau wie `new URL()` in JavaScript. Fange ihn ab und antworte mit 400.
2. **(mittel) `zahl_lesen(text, name, minimum, maximum)`** – Eine strenge Zahlenprüfung
   mit Whitelist. Achtung, Python hat eigene Fallen: `float(" 7 ")`, `float("1e3")`,
   `float("nan")` und `float("1_000")` klappen alle. Das deutsche Komma soll erlaubt sein.
3. **(schwerer) `als_fertig_markieren(conn, ...)`** – Das `UPDATE` mit Bedingung, mit
   SQLite. Im Moment steht dort der **alte Fehler**. Die Tests zeigen dir, wann er zuschlägt.

Am Anfang sind die Tests rot, das ist normal. Jeder Test sagt, was er erwartet hat.
Lösung: `solution.py` im selben Ordner – erst nach dem eigenen Versuch.

## Quiz

1. Warum kann eine einzige kaputte Anfrage einen Node.js-Server für alle stoppen?
   - a) Weil Node für jede Anfrage einen neuen Prozess startet
   - b) Weil alle Anfragen in einem Prozess laufen und ein ungefangener Fehler den Prozess beendet
   - c) Weil der Browser den Server nach einem Fehler sperrt

2. Was liefert `Number('0x10')` in JavaScript?
   - a) `NaN`  b) `0`  c) `16`  d) einen Fehler

3. Was macht `new Date('2026-02-30')` in JavaScript?
   - a) Es wirft einen Fehler
   - b) Es ergibt `Invalid Date`
   - c) Es ergibt still den 2. März 2026

4. Warum ist eine Whitelist (erlaubte Form beschreiben) besser als eine Blacklist (verbotene Fälle aufzählen)?
   - a) Sie ist schneller
   - b) Bei einer Blacklist vergisst man leicht einen Fall, die Whitelist lässt nur Bekanntes durch
   - c) Sie braucht keine Fehlermeldungen

5. Das `UPDATE ... WHERE id = ? AND (SELECT COUNT(*) ...) >= ?` findet keine passende Zeile. Was passiert?
   - a) Die Datenbank meldet einen SQL-Fehler
   - b) Es wird keine Zeile geändert (0 rows affected); das Beben wird beim nächsten Abholen neu berechnet
   - c) Die Positionen werden gelöscht

<details><summary>Antworten</summary>

1. **b** – Node.js arbeitet mit einem Prozess und einer Ereignisschleife für alle Anfragen. Ein Fehler, den niemand fängt, beendet diesen einen Prozess – und damit den Dienst für alle.
2. **c** – `Number` versteht die Hexadezimal-Schreibweise `0x`. Darum prüft `app.js` jetzt erst mit einem regulären Ausdruck.
3. **c** – V8 (die JavaScript-Maschine von Node und Chrome) rechnet den Überlauf still weiter: 30. Februar = 2. März. Darum die Gegenprobe in `parseDate`.
4. **b** – Was nicht ausdrücklich erlaubt ist, wird abgelehnt. Neue, unbekannte Tricks fallen automatisch durch.
5. **b** – Ein `UPDATE` ohne Treffer ist kein Fehler. Genau das nutzen wir: Ohne alle Positionen bleibt `sky_computed = 0`.

</details>

## IHK-Bezug

- **Qualitätssicherung / Testen:** Fehler nachstellen, Fix prüfen, Re-Review; Grenzwerte und ungültige Eingaben testen (Äquivalenzklassen, Grenzwertanalyse).
- **Datenbanken / SQL:** `UPDATE` mit `WHERE` und Unterabfrage (`COUNT(*)`, `NOT EXISTS`), parametrisierte Abfragen, Datenkonsistenz.
- **Client-Server / HTTP:** Request, Header (`Host`), Statuscodes 200, 400, 404, 405.
- **IT-Sicherheit:** Eingabevalidierung, Verfügbarkeit (ein Schutzziel der IT-Sicherheit: Vertraulichkeit, Integrität, Verfügbarkeit), Denial of Service.
- **Programmierung:** Ausnahmebehandlung (`try/catch`, `try/except`), Datentypen und Typumwandlung, reguläre Ausdrücke.

## Wörter, die du kennen solltest

- **Defensives Programmieren** – davon ausgehen, dass Eingaben und Abläufe schiefgehen können, und das sauber behandeln.
- **Ungefangene Ausnahme (uncaught exception)** – ein Fehler, den kein `try/catch` auffängt; in Node beendet er den Prozess.
- **Eingabevalidierung** – prüfen, ob eine Eingabe die erwartete Form und den erlaubten Bereich hat, bevor man sie benutzt.
- **Whitelist / Blacklist** – nur Erlaubtes durchlassen / nur Verbotenes aufzählen und blocken.
- **Regulärer Ausdruck (Regex)** – ein Suchmuster für Text, z. B. `^[+-]?\d+(\.\d+)?$` für eine einfache Dezimalzahl.
- **Gegenprobe (Round-Trip)** – einen Wert umwandeln und zurück, und prüfen, ob dasselbe herauskommt.
- **HTTP 400 Bad Request** – Statuscode für „deine Anfrage ist kaputt oder ungültig“.
- **Denial of Service (DoS)** – ein Dienst ist nicht mehr erreichbar, absichtlich oder durch einen Fehler ausgelöst.
- **Bedingtes UPDATE** – ein `UPDATE`, dessen `WHERE` zusätzlich prüft, ob eine Voraussetzung erfüllt ist.
- **Idempotent** – zweimal ausführen hat dasselbe Ergebnis wie einmal (z. B. `REPLACE INTO`).
- **Transaktion** – mehrere SQL-Befehle, die nur gemeinsam gelten: alle oder keiner.
- **`rowcount` / affected rows** – wie viele Zeilen ein `UPDATE` oder `DELETE` geändert hat.
