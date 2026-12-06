# Lernfortschritt – Pascal

## Einstellungen

- **Sprache der Lektionen:** Deutsch (für die Klasse). Kam mit dem Auftrag vom 2026-12-06 –
  noch von Pascal bestätigen lassen.
- **Übungssprache:** Python (pytest, `make learn`), obwohl das Projekt JavaScript ist.
  Die Lektionen zeigen den echten JS-Code und vergleichen mit Python.

## Behandelte Konzepte

| Datum | Lektion | Konzepte |
|---|---|---|
| 2026-12-06 | 01 Defensiv programmieren | ungefangene Ausnahme beendet den Node-Prozess, `try/catch` um `new URL`, feste Basis statt Host-Header, HTTP 400, Whitelist-Regex, JS-Fallen (`Number('')`, `Number('0x10')`, `1e3`, `new Date('2026-02-30')`), Gegenprobe beim Datum, Jahresgrenzen gegen DoS, deutsches Komma, bedingtes `UPDATE` mit `COUNT(*)`-Unterabfrage, `rowcount`, idempotent (`REPLACE`), Reparatur mit `NOT EXISTS` |

## Erledigte Übungen

| Lektion | Status |
|---|---|
| 01 | noch nicht begonnen |

## Was Pascal schwer fand

_Nach den Übungen fragen._ Darauf achten:
- 01: dass ein `UPDATE` ohne Treffer **kein** Fehler ist (0 rows affected) – und dass wir genau das nutzen.
- 01: Regex-Syntax (`^`, `$`, `?`, Gruppen) – evtl. eine Mini-Einheit nur zu regulären Ausdrücken.
- 01: warum Node bei einem Fehler den **ganzen** Prozess beendet (Ereignisschleife, ein Prozess).

## Wiederholen

- Grenzwertanalyse / Äquivalenzklassen mit den Eingaben aus Lektion 01 (prüfungsnah, gut auf Papier).
- SQL-Unterabfragen (`COUNT(*)`, `EXISTS` / `NOT EXISTS`) – Datenbanken stehen auf Pascals Vermeide-Liste.

## Was er schon kann

- JavaScript/Node-Grundlagen und das Projekt selbst (Node-RED, MariaDB, Grafana, Docker).
- Python-Grundlagen und pytest-Übungen aus SUN-Scripe (Lektionen zu Exceptions, `raise ... from e`, `try/finally`).
