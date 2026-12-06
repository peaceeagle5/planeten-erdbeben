# Security: <spec name>

## What's worth protecting
- …

## Data flow and trust boundaries

```
[User/browser] ══(internet)══▶ [Flask app] ──▶ [PostgreSQL]
                                   │
                                   └──▶ [outside API]
══ = untrusted boundary
```

## Top risks
| Risk | What could happen | Likelihood | Fix |
|---|---|---|---|
| | | low / med / high | |

## Rules for the coder
- [ ] …

## Review findings
| # | Severity | Where | Problem | Status |
|---|---|---|---|---|
