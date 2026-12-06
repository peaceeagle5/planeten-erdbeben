# Senior Coder checks – stack-aware: each part only runs if that stack exists.
.PHONY: install check check-js check-python check-rust audit learn learn-check

# Python for the learn/ exercises: the project's .venv if it exists (it has pytest), else python3.
PYTHON ?= $(if $(wildcard .venv/bin/python),$(CURDIR)/.venv/bin/python,python3)
PY_EXCLUDE = ./tests,./.venv,./venv,./learn

install:
	@if [ -f package.json ]; then npm ci; fi
	@if [ -f pyproject.toml ]; then pip install -e ".[dev]"; else echo "(no pyproject.toml – Python install skipped)"; fi

# JavaScript: lint, unit tests, and the learning units with their model solutions.
JS_TESTS = shared/ src/ grafana/ setup-wizard/lib/ lern-cockpit/ node-red/ tools/korrelation.test.js tests/acceptance/

check-js:
	@if [ -f package.json ]; then \
		npx eslint . && node --test $(JS_TESTS) && LOESUNG=1 npm run --silent lernen; \
	else echo "(no package.json – JS checks skipped)"; fi

check-python:
	@if [ -f pyproject.toml ]; then \
		ruff check . && ruff format --check . && mypy . && \
		bandit -q -r . -x $(PY_EXCLUDE) && pytest; \
	else echo "(no pyproject.toml – Python checks skipped)"; fi

check-rust:
	@if [ -f rust/Cargo.toml ]; then \
		cd rust && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test; \
	else echo "(no rust/ folder – Rust checks skipped)"; fi

# The gate before any code is handed over. Stack step adds more (JS, Kotlin…) here.
check: check-js check-python check-rust
	@echo "✅ All checks passed"

# Deeper security scan (security agent + CI; needs internet)
audit:
	@if [ -f package.json ]; then npm audit --omit=dev --audit-level=high; fi
	@if [ -f pyproject.toml ]; then bandit -q -r . -x $(PY_EXCLUDE) && pip-audit --skip-editable; fi
	@if [ -f rust/Cargo.toml ]; then cd rust && cargo audit; fi
	@echo "✅ Audit done"

# Learning exercises (not part of check – they start unsolved on purpose)
learn:
	@for d in learn/exercises/*/; do [ -d "$$d" ] || continue; \
		echo "── $$d"; (cd "$$d" && $(PYTHON) -m pytest -q -p no:cacheprovider -o addopts="" test_exercise.py) || true; \
	done

learn-check:
	@for d in learn/exercises/*/; do [ -d "$$d" ] || continue; \
		echo "── $$d"; (cd "$$d" && SOLUTION=1 $(PYTHON) -m pytest -q -p no:cacheprovider -o addopts="" test_exercise.py) || exit 1; \
	done
	@echo "✅ All solutions pass"
