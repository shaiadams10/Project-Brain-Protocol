---
name: project-brain-protocol
description: Install, initialize, and maintain a lightweight second-brain protocol across AI coding agents and sessions, including blank-folder purpose discovery and ongoing project-context maintenance.
---

# Project Brain Protocol Skill

## 1. Activation
Use this skill when installing or initializing Project Brain Protocol, or when a project contains `docs/context.md` and `docs/map.md` (indicating that it already uses the protocol).

## 2. Initialization Discovery
- First check whether `AGENTS.md`, `docs/context.md`, and `docs/map.md` already exist. Preserve existing brain files; do not reinitialize them.
- Inspect the target folder before initialization. Ignore version-control metadata such as `.git` when deciding whether it contains project files.
- If the folder has no project files, ask the user one brief, direct question and wait for the answer: **“What is this project about?”**
- Do not infer a blank project's purpose from its folder name and do not use a generic non-interactive description unless the user explicitly requested unattended/default initialization.
- If project files exist, inspect the README, manifests, configuration, and representative source files to discover the project name, purpose, tech stack, commands, and conventions.
- For an existing project, use what the files establish and ask concise clarification questions only for material information that remains unclear. Do not ask the user to repeat facts already evident in the project.
- Initialize only after this discovery step, using the user's answer for a blank project or the discovered and clarified facts for an existing project. If non-interactive initialization creates a generic description, replace it in `AGENTS.md` and `docs/context.md` with those facts before considering setup complete.

## 3. Existing Project Upgrades
- Updating the `brain` CLI does not automatically rewrite project-owned brain files.
- Never rerun `brain init` over an initialized project.
- Run `brain upgrade --check` to determine whether the project's managed protocol block is current.
- If an update is available, run `brain upgrade` and review the proposed managed block before applying it.
- Use `brain upgrade --apply` only when the preview identifies a recognized migration. It backs up `AGENTS.md`, changes only the managed protocol block, refreshes recognized auto-generated agent configs, records the upgrade, and runs `brain check`.
- Treat unmarked agent-specific instruction files as custom; the upgrade must report and preserve them.
- If the command cannot recognize safe block boundaries, stop and report the issue instead of overwriting `AGENTS.md`.
- Keep custom project instructions outside the `project-brain-protocol:start` and `project-brain-protocol:end` markers.

## 4. Session Start Protocol
- Read `docs/context.md` to understand current project state, recent changes, and next steps.
- Read `docs/map.md` to understand the codebase structure and what each file does.
- This gives you full project context in ~500-1500 tokens.

## 5. During Work Protocol
- After making ANY code or documentation change, run `brain check` in the terminal.
- If `brain check` reports issues (exit code 1), update the brain files before proceeding:
  - `docs/map.md`: Add/remove/update entries for changed files.
  - `docs/context.md`: Add a new Recent Changes entry.
- Do NOT consider your task complete until `brain check` passes.

## 6. Checkpoint Protocol
- After completing a feature, bug fix, or refactor, add a rolling window entry to `docs/context.md`.
- Entry format: date, summary, what changed, why, files affected.
- If Recent Changes exceeds 10 entries, compress the oldest into History Summary.

## 7. Map Maintenance
- When creating, deleting, or renaming ANY file (code, docs, config, assets), update `docs/map.md` immediately.
- Each entry needs: file path, one-line purpose description, today's date.

## 8. AGENTS.md Maintenance
- Treat `AGENTS.md` as durable project-wide instructions, not as a change log.
- Update it when stable facts become known or change, including the project purpose, tech stack, package manager, build/test/run commands, coding conventions, and architectural constraints.
- In a project initialized while blank, replace generic placeholders and fill the relevant sections as soon as the project direction or implementation establishes the real values.
- Keep temporary status, current focus, next steps, and recent work in `docs/context.md`.
- Record meaningful `AGENTS.md` updates in `docs/context.md` and keep the `AGENTS.md` map entry current.

## 9. Graphify Integration (optional)
- If `brain check` suggests Graphify, inform the user.
- If `graphify-out/` directory exists, reference `graphify-out/GRAPH_REPORT.md` for architectural context.

## 10. Rules
- NEVER skip the pre-flight read of `docs/context.md` and `docs/map.md`.
- NEVER leave brain files stale after making changes.
- Keep `docs/context.md` entries concise (2-4 bullet points per entry).
- Keep `docs/map.md` purpose descriptions to one line.
- Prefer running `brain check` over manually checking file state.
