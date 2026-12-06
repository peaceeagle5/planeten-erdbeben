"""Musterlösung zu Lektion 01 – Defensiv programmieren."""

import re
import sqlite3
from urllib.parse import urlsplit

# ── Übung 1 ─────────────────────────────────────────────────────────────────


def antwort(pfad: str) -> tuple[int, str]:
    """Beantwortet einen Request-Pfad; ein kaputter Pfad gibt 400 statt Absturz."""
    try:
        teile = urlsplit(pfad)
    except ValueError:  # nur diesen Fehler – andere Fehler sollen wir sehen
        return (400, "Bad request path")
    if teile.path == "/health":
        return (200, "ok")
    return (404, "Not found")


# ── Übung 2 ─────────────────────────────────────────────────────────────────

# [0-9] statt \d: in Python passt \d auch auf andere Ziffern wie "٣".
DEZIMALZAHL = re.compile(r"[+-]?[0-9]+([.,][0-9]+)?")


def zahl_lesen(text: str | None, name: str, minimum: float, maximum: float) -> float:
    """Liest eine einfache Dezimalzahl (auch mit deutschem Komma) im Bereich minimum..maximum."""
    sauber = (text or "").strip()
    if sauber == "":
        raise ValueError(f"Fehlender Parameter: {name}")
    if not DEZIMALZAHL.fullmatch(sauber):
        raise ValueError(f"Ungültig: {name} muss zwischen {minimum} und {maximum} liegen")
    zahl = float(sauber.replace(",", "."))
    if not minimum <= zahl <= maximum:
        raise ValueError(f"Ungültig: {name} muss zwischen {minimum} und {maximum} liegen")
    return zahl


# ── Übung 3 ─────────────────────────────────────────────────────────────────


def als_fertig_markieren(
    conn: sqlite3.Connection, event_id: int, mondphase: float, anzahl_koerper: int
) -> bool:
    """Markiert ein Beben nur dann als fertig, wenn alle Positionen gespeichert sind."""
    cursor = conn.execute(
        "UPDATE events SET moon_phase_deg = ?, sky_computed = 1 "
        "WHERE id = ? AND (SELECT COUNT(*) FROM body_positions WHERE event_id = ?) >= ?",
        (mondphase, event_id, event_id, anzahl_koerper),
    )
    return cursor.rowcount == 1
