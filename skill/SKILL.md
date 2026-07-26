---
name: project-brain-protocol
description: Lightweight second-brain protocol for maintaining project context across AI coding agents and sessions. Automatically keeps codebase documentation fresh and prevents files from going stale.
---

# Project Brain Protocol Skill

## 1. Activation
This skill activates automatically when a project contains `docs/context.md` and `docs/map.md` files (indicating it uses the Brain Protocol).

## 2. Session Start Protocol
- Read `docs/context.md` to understand current project state, recent changes, and next steps.
- Read `docs/map.md` to understand the codebase structure and what each file does.
- This gives you full project context in ~500-1500 tokens.

## 3. During Work Protocol
- After making ANY code or documentation change, run `brain check` in the terminal.
- If `brain check` reports issues (exit code 1), update the brain files before proceeding:
  - `docs/map.md`: Add/remove/update entries for changed files.
  - `docs/context.md`: Add a new Recent Changes entry.
- Do NOT consider your task complete until `brain check` passes.

## 4. Checkpoint Protocol
- After completing a feature, bug fix, or refactor, add a rolling window entry to `docs/context.md`.
- Entry format: date, summary, what changed, why, files affected.
- If Recent Changes exceeds 10 entries, compress the oldest into History Summary.

## 5. Map Maintenance
- When creating, deleting, or renaming ANY file (code, docs, config, assets), update `docs/map.md` immediately.
- Each entry needs: file path, one-line purpose description, today's date.

## 6. Graphify Integration (optional)
- If `brain check` suggests Graphify, inform the user.
- If `graphify-out/` directory exists, reference `graphify-out/GRAPH_REPORT.md` for architectural context.

## 7. Rules
- NEVER skip the pre-flight read of `docs/context.md` and `docs/map.md`.
- NEVER leave brain files stale after making changes.
- Keep `docs/context.md` entries concise (2-4 bullet points per entry).
- Keep `docs/map.md` purpose descriptions to one line.
- Prefer running `brain check` over manually checking file state.
