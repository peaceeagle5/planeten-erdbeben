# Lernen mit „Planeten & Erdbeben“ – Lektionen aus dem echten Code

Diese Lektionen erklären, **wie und warum** der Code so gebaut ist, an echten Fehlern
und Entscheidungen aus dem Projekt. Jede Lektion funktioniert für sich, die Reihenfolge
unten ist aber der beste Lernweg.

(Die Lerneinheiten in `lernen/` sind etwas anderes: der JavaScript-Kurs für die Klasse
mit `npm run lernen`. Hier in `learn/` geht es um das, was wir beim Bauen gelernt haben.)

## So benutzt du eine Lektion

1. Lies die Lektion in `lessons/`.
2. Öffne den passenden Ordner in `exercises/` und bearbeite `exercise.py`
   (eine Funktion nach der anderen, von leicht nach schwer).
3. Starte im Projektordner `make learn`. Jeder Test sagt dir, was er erwartet hat.
4. Festgefahren? `solution.py` liegt im selben Ordner. Vergleiche nach deinem Versuch.

```bash
make learn          # deine Übungen: am Anfang rot, das ist normal
make learn-check    # die Musterlösungen (immer grün)
```

Die Übungen brauchen Python 3.12+ mit **pytest**. Prüfen: `python3 -m pytest --version`.
Fehlt pytest, installiere es für das `python3`, das du benutzt (z. B. `python3 -m pip install pytest`).

## Lernweg

| # | Lektion | Du lernst | Übungen |
|---|---|---|---|
| 01 | [Defensiv programmieren – drei echte Fehler aus der Nacht-Review](lessons/01-defensiv-programmieren.md) | warum ein Request einen Node-Server stoppen kann, `try/catch`, strenge Eingabeprüfung (Whitelist, JS-Fallen wie `Number('0x10')`, 30. Februar), bedingtes `UPDATE` statt falschem „fertig“ | `exercises/01-defensiv-programmieren/` |

Wörter aus allen Lektionen: [GLOSSARY.md](GLOSSARY.md).
