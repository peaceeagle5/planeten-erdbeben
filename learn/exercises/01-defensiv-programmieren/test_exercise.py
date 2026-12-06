"""Tests zu Lektion 01. Start mit `make learn` (SOLUTION=1 testet die Musterlösung)."""

import os
import sqlite3
from collections.abc import Callable, Iterator

import pytest

if os.environ.get("SOLUTION"):
    from solution import als_fertig_markieren, antwort, zahl_lesen
else:
    from exercise import als_fertig_markieren, antwort, zahl_lesen


# ── Übung 1: antwort ────────────────────────────────────────────────────────


def test_1_health_gibt_200() -> None:
    assert antwort("/health") == (200, "ok"), 'antwort("/health") soll (200, "ok") liefern'


def test_1_unbekannter_pfad_gibt_404() -> None:
    assert antwort("/gibts-nicht") == (404, "Not found"), "unbekannte Pfade sollen 404 liefern"


def test_1_kaputter_pfad_gibt_400_statt_absturz() -> None:
    try:
        ergebnis = antwort("//[x")
    except ValueError as e:
        pytest.fail(
            f'antwort("//[x") ist abgestürzt: ValueError: {e}\n'
            "Im echten Server wäre jetzt der ganze Prozess weg. "
            "Setze urlsplit() in try/except ValueError und gib (400, 'Bad request path') zurück."
        )
    assert ergebnis == (400, "Bad request path"), f"erwartet (400, 'Bad request path'), bekommen {ergebnis!r}"


# ── Übung 2: zahl_lesen ─────────────────────────────────────────────────────


def erwarte_fehler(funktion: Callable[[], object], soll_enthalten: str) -> None:
    """Prüft, dass funktion() einen ValueError mit dem erwarteten Text wirft."""
    try:
        ergebnis = funktion()
    except ValueError as e:
        assert soll_enthalten in str(e), f"Die Meldung soll '{soll_enthalten}' enthalten, war aber: {e}"
        return
    pytest.fail(f"Erwartet war ein ValueError mit '{soll_enthalten}', aber zurück kam {ergebnis!r}")


@pytest.mark.parametrize(
    ("text", "erwartet"),
    [("52.5", 52.5), ("-13", -13.0), (" 7 ", 7.0), ("4,5", 4.5), ("+0.25", 0.25)],
)
def test_2_gueltige_zahlen(text: str, erwartet: float) -> None:
    assert zahl_lesen(text, "lat", -90, 90) == erwartet, f"zahl_lesen({text!r}) soll {erwartet} liefern"


@pytest.mark.parametrize("text", [None, "", "   "])
def test_2_fehlender_wert(text: str | None) -> None:
    erwarte_fehler(lambda: zahl_lesen(text, "lat", -90, 90), "Fehlender Parameter: lat")


@pytest.mark.parametrize("text", ["0x10", "1e3", "nan", "inf", "1_000", "52abc", "4,5,6", "٣"])
def test_2_seltsame_texte_werden_abgelehnt(text: str) -> None:
    erwarte_fehler(lambda: zahl_lesen(text, "lat", -90, 900), "Ungültig: lat")


@pytest.mark.parametrize("text", ["90.5", "-91", "1000"])
def test_2_ausserhalb_des_bereichs(text: str) -> None:
    erwarte_fehler(lambda: zahl_lesen(text, "lat", -90, 90), "zwischen -90 und 90")


# ── Übung 3: als_fertig_markieren ───────────────────────────────────────────

KOERPER = ["Sun", "Moon", "Mars"]


@pytest.fixture
def db() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(":memory:")
    conn.executescript(
        """
        CREATE TABLE events (id INTEGER PRIMARY KEY, moon_phase_deg REAL, sky_computed INTEGER DEFAULT 0);
        CREATE TABLE body_positions (event_id INTEGER, body TEXT, PRIMARY KEY (event_id, body));
        INSERT INTO events (id) VALUES (1), (2), (3);
        """
    )
    yield conn
    conn.close()


def positionen_speichern(conn: sqlite3.Connection, event_id: int, koerper: list[str]) -> None:
    conn.executemany("INSERT INTO body_positions VALUES (?, ?)", [(event_id, k) for k in koerper])


def status(conn: sqlite3.Connection, event_id: int) -> tuple[int, float | None]:
    zeile = conn.execute("SELECT sky_computed, moon_phase_deg FROM events WHERE id = ?", (event_id,)).fetchone()
    return (zeile[0], zeile[1])


def test_3_alle_positionen_da_wird_fertig(db: sqlite3.Connection) -> None:
    positionen_speichern(db, 1, KOERPER)
    assert als_fertig_markieren(db, 1, 123.4, len(KOERPER)) is True, "alle 3 Positionen da -> True erwartet"
    assert status(db, 1) == (1, 123.4), "sky_computed soll 1 und moon_phase_deg 123.4 sein"


def test_3_positionen_fehlen_bleibt_offen(db: sqlite3.Connection) -> None:
    positionen_speichern(db, 1, KOERPER[:2])  # das Speichern ist nach 2 von 3 abgebrochen
    ergebnis = als_fertig_markieren(db, 1, 123.4, len(KOERPER))
    assert status(db, 1)[0] == 0, (
        "Nur 2 von 3 Positionen gespeichert, trotzdem steht sky_computed = 1. "
        "Das Beben würde nie neu berechnet. Hänge an das WHERE eine Bedingung mit "
        "(SELECT COUNT(*) FROM body_positions WHERE event_id = ?) >= ? an."
    )
    assert ergebnis is False, "wenn nichts markiert wurde, soll die Funktion False zurückgeben"


def test_3_keine_positionen_bleibt_offen(db: sqlite3.Connection) -> None:
    als_fertig_markieren(db, 2, 10.0, len(KOERPER))
    assert status(db, 2) == (0, None), "ohne Positionen darf das Beben nicht angefasst werden"


def test_3_unbekanntes_beben_gibt_false(db: sqlite3.Connection) -> None:
    assert als_fertig_markieren(db, 99, 10.0, len(KOERPER)) is False, (
        "Beben 99 gibt es nicht – das UPDATE ändert 0 Zeilen, also False (Tipp: cursor.rowcount)"
    )


def test_3_andere_beben_bleiben_unberuehrt(db: sqlite3.Connection) -> None:
    positionen_speichern(db, 1, KOERPER)
    als_fertig_markieren(db, 1, 123.4, len(KOERPER))
    assert status(db, 3) == (0, None), "das UPDATE darf nur das eine Beben ändern (WHERE id = ?)"
