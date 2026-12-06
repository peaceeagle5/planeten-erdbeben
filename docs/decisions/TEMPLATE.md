# Stack decision: <spec name>

## Options offered
- **A – <name>:** one line
- **B – <name>:** one line
- **C – <name>:** one line

## Pascal chose: <A / B / C / mix>
Why: …

## The chosen stack

```
<diagram of the chosen stack>
```

| Part | Language / tool | Why |
|---|---|---|
| e.g. Web pages + API | Python (Flask) | Mostly waits on the database |
| e.g. File parser | Rust | Parses 2 GB files, needs to be fast |
| e.g. Database | PostgreSQL | Relational data, his core stack |

## Checks added to `make check`
- …

## Measured or guessed? (for any speed-based choice)
- [ ] Measured (numbers: …)
- [ ] Estimated – re-check after version 1
