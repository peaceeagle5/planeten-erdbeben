# Senior Coder checks – stack-aware: each part only runs if that stack exists.
.PHONY: install check check-python check-rust audit learn learn-check

PY_EXCLUDE = ./tests,./.venv,./venv,./learn

install:
	@if [ -f pyproject.toml ]; then pip install -e ".[dev]"; else echo "(no pyproject.toml – nothing to install)"; fi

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
check: check-python check-rust
	@echo "✅ All checks passed"

# Deeper security scan (security agent + CI; needs internet)
audit:
	@if [ -f pyproject.toml ]; then bandit -q -r . -x $(PY_EXCLUDE) && pip-audit --skip-editable; fi
	@if [ -f rust/Cargo.toml ]; then cd rust && cargo audit; fi
	@echo "✅ Audit done"

# Learning exercises (not part of check – they start unsolved on purpose)
learn:
	@for d in learn/exercises/*/; do [ -d "$$d" ] || continue; \
		echo "── $$d"; (cd "$$d" && python3 -m pytest -q -p no:cacheprovider -o addopts="" test_exercise.py) || true; \
	done

learn-check:
	@for d in learn/exercises/*/; do [ -d "$$d" ] || continue; \
		echo "── $$d"; (cd "$$d" && SOLUTION=1 python3 -m pytest -q -p no:cacheprovider -o addopts="" test_exercise.py) || exit 1; \
	done
	@echo "✅ All solutions pass"
