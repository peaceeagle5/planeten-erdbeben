"""Übungen zu Lektion 01 – Defensiv programmieren.

Bearbeite eine Funktion nach der anderen und starte danach `make learn`.
Jeder Test sagt dir, was er erwartet hat. Lösung: solution.py (erst selbst probieren!).
"""

import sqlite3
from urllib.parse import urlsplit

# ── Übung 1 (leicht): Ein kaputter Request darf den Server nicht stoppen ─────


def antwort(pfad: str) -> tuple[int, str]:
    """Beantwortet einen Request-Pfad wie ein kleiner Webserver.

    - "/health"           -> (200, "ok")
    - jeder andere Pfad   -> (404, "Not found")
    - Pfad, bei dem urlsplit() einen ValueError wirft (z. B. "//[x")
                          -> (400, "Bad request path")

    Wie `new URL()` in app.js wirft auch Pythons urlsplit() bei manchen Pfaden
    eine Exception. Fange genau diesen Fehler (ValueError) ab, nicht alles.
    """
    # TODO: urlsplit() kann einen ValueError werfen. Fange ihn ab und gib 400 zurück.
    teile = urlsplit(pfad)
    if teile.path == "/health":
        return (200, "ok")
    return (404, "Not found")


# ── Übung 2 (mittel): Eine Zahl streng prüfen ───────────────────────────────


def zahl_lesen(text: str | None, name: str, minimum: float, maximum: float) -> float:
    """Liest eine Zahl aus einem Text (z. B. einem URL-Parameter) – streng.

    Erlaubt:   "52.5", "-13", " 7 " (Leerzeichen außen), "4,5" (deutsches Komma -> 4.5)
    Abgelehnt: None, "" und "   "      -> ValueError("Fehlender Parameter: <name>")
               "0x10", "1e3", "nan", "inf", "1_000", "52abc", "4,5,6",
               andere Ziffern als 0-9 (z. B. arabisch "٣")
               und Zahlen außerhalb von minimum..maximum
                                       -> ValueError("Ungültig: <name> muss zwischen <minimum> und <maximum> liegen")

    Tipp: Prüfe zuerst mit einem regulären Ausdruck, ob der Text wie eine
    einfache Dezimalzahl aussieht (Whitelist). Erst danach float() aufrufen.
    """
    # TODO: float() allein ist zu großzügig ("1e3", "nan", " 7 ", "1_000" gehen durch).
    return float(text or "0")


# ── Übung 3 (schwerer): Nur "fertig" melden, wenn die Daten wirklich da sind ──


def als_fertig_markieren(
    conn: sqlite3.Connection, event_id: int, mondphase: float, anzahl_koerper: int
) -> bool:
    """Setzt sky_computed = 1 und moon_phase_deg für ein Beben – aber NUR, wenn in
    body_positions schon mindestens `anzahl_koerper` Zeilen für dieses Beben stehen.

    Gibt True zurück, wenn das Beben jetzt als fertig markiert ist, sonst False.
    Tabellen: events(id, moon_phase_deg, sky_computed),
              body_positions(event_id, body).

    Regeln: ein einziges UPDATE mit Bedingung (Unterabfrage mit COUNT(*)),
    Werte nur über ?-Platzhalter, nie in den SQL-Text einbauen.
    Tipp: cursor.rowcount sagt, wie viele Zeilen das UPDATE geändert hat.
    """
    # TODO: Das ist genau der alte Fehler – es markiert immer, auch ohne Positionen.
    conn.execute(
        "UPDATE events SET moon_phase_deg = ?, sky_computed = 1 WHERE id = ?",
        (mondphase, event_id),
    )
    return True
