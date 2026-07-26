# Project Brain Protocol (PROTOCOL.md)

## Overview
The Brain Protocol is a lightweight second-brain protocol for maintaining project context across AI coding agents and sessions. It automatically keeps codebase documentation fresh, prevents files from going stale, and provides a cross-agent context format. 

Its core philosophy is:
- **Lightweight**: Easy to parse and read by AI agents with minimal tokens.
- **Cross-agent**: Compatible out-of-the-box with different AI coding tools.
- **Auto-maintained**: Agents keep the protocol updated iteratively through commands and rules.

## File Structure
The Brain Protocol relies on the following core files, typically housed in `docs/` or the project root:

1. `AGENTS.md`: The main entry point instructing agents on protocol adherence.
2. `docs/context.md`: Project state, next steps, and a rolling window of recent changes.
3. `docs/map.md`: A manifest mapping all files in the project to their purposes.

## Initialization Discovery
Initialization begins by inspecting the target folder, excluding version-control metadata such as `.git`:

- **No project files**: Ask the user one brief question — “What is this project about?” — and wait for the answer before creating the brain files. Do not infer the purpose from the folder name or silently use a generic description.
- **Project files exist**: Discover the project name, purpose, stack, commands, and conventions from the README, manifests, configuration, and representative source files. Ask only about material details that remain unclear.
- **Protocol already exists**: Preserve the existing brain files and do not reinitialize them.

Unattended initialization may use default values when the user intentionally requests a non-interactive workflow. If it creates a generic description, replace that description in `AGENTS.md` and `docs/context.md` with the discovered or user-provided purpose before considering setup complete.

## AGENTS.md Spec
This file instructs agents to respect the Brain Protocol.
- **Format**: Markdown
- **Required Sections**: 
  - Welcome / Protocol intro
  - Core files instructions
  - Rules (read before change, update after change)
- **Placement**: Project root or `.github/` folder depending on the system.
- **Maintenance**: Update it when durable project-wide facts become known or change, including purpose, stack, package manager, commands, conventions, and architectural constraints.
- **Blank-project follow-up**: Replace generic placeholders as soon as the project direction or implementation establishes real values.
- **Boundary**: Keep temporary status and recent work in `docs/context.md`; `AGENTS.md` is not a change log.
- **Managed block**: The Brain Protocol rules are enclosed by versioned `project-brain-protocol:start` and `project-brain-protocol:end` comments. Project-specific instructions belong outside those markers.

## context.md Spec
Tracks the rolling state of the project.
- **Rolling Window Format**:
  - Maximum of 10 entries in the `Recent Changes` section.
- **Compression Rules**:
  - When the 11th entry is added, the oldest entry is converted to a single-line summary (date + summary) and moved to the `History Summary` section.
- **Section Definitions**:
  - **Current Focus / Next Steps**: What needs to be done.
  - **Recent Changes**: Detailed changes (date, summary, what changed, why, files affected).
  - **History Summary**: Compressed single-line entries of older changes.

## map.md Spec
Serves as the project's file manifest and architectural index.
- **Format**: Markdown Table
- **Required Columns**:
  - File Path
  - Purpose (One line)
  - Date Updated
- **Architecture Overview Section**: High-level system structure.
- **Graphify Section**: Reference to deeper relationship graphs if available.

## CLI Commands
The Brain Protocol provides a CLI to automate and verify context:

- `brain init`: Initializes the brain files in a new project.
- `brain upgrade`: Previews an available update to the managed Brain Protocol block.
- `brain upgrade --check`: Returns exit code `1` when the project protocol is outdated.
- `brain upgrade --apply`: Backs up `AGENTS.md`, applies a recognized migration, records it, and validates the project.
- `brain check`: Validates brain files against project state (detects stale files).
- `brain sync`: Re-syncs the map file with the filesystem.
- `brain status`: Displays a high-level summary of the protocol's health.
- `brain add-agent <agent>`: Configures project for a specific AI agent's required rules file.
- `brain graphify`: (Optional) Generates deep dependency graphs for complex projects.

## Anti-Staleness Rules
- **Pre-flight**: AI must read `docs/context.md` and `docs/map.md` before coding.
- **Post-flight**: AI must run `brain check` after changes. If it fails, update brain files.
- **Checkpoint Protocol**: Add an entry to `docs/context.md` upon feature/fix completion.
- **Map Maintenance**: Any file creation/deletion/rename requires an immediate update to `docs/map.md`.
- **AGENTS.md Maintenance**: When durable project-wide facts become known or change, update `AGENTS.md`, record the meaningful change in `docs/context.md`, and keep its map entry current.
- **Generic-description reminder**: `brain check` warns when `AGENTS.md` still contains the unattended `<project name> project` fallback. The reminder is non-failing because unattended initialization is an explicitly supported workflow.
- **Protocol-version reminder**: `brain check` warns when the installed managed block is legacy or differs from the CLI package version and points to `brain upgrade`.

## Upgrade Safety
`brain upgrade` owns only the marked Brain Protocol block in `AGENTS.md`. Its default mode is a read-only preview.

When `--apply` is used:

1. The existing `AGENTS.md` is copied to `.brain/backups/`.
2. Only the recognized legacy or versioned Brain Protocol block is replaced.
3. Content outside the managed block is preserved byte-for-byte.
4. Recognized auto-generated agent configs are backed up and refreshed; unmarked/custom agent configs are preserved.
5. An upgrade checkpoint is added to `docs/context.md`, with the 10-entry rolling window maintained.
6. Dates for affected files in `docs/map.md` are refreshed.
7. `brain check` runs and its result becomes the command result.

If safe block boundaries cannot be identified, the command exits without modifying files.

## Rolling Window Algorithm
1. New entries are added at the top of the `Recent Changes` list.
2. When the count exceeds 10, the oldest entry at the bottom is removed from `Recent Changes`.
3. Its summary (one line: `date + summary`) is appended to `History Summary`.
4. `History Summary` grows over time but each entry is only one line, saving tokens.

## Complexity Scoring
`brain check` evaluates project complexity to suggest advanced tools like Graphify:
- **Signals evaluated**: Cross-file imports, tech stack diversity, directory depth, config file count.
- **Weighted Formula**: Each signal adds weight to a total complexity score.
- **Graphify Threshold**: If the score exceeds a threshold, `brain check` advises running `brain graphify` to generate `GRAPH_REPORT.md`.

## Cross-Agent Compatibility
The protocol is designed to be agent-agnostic. While `AGENTS.md` is standard for Google Antigravity and OpenAI Codex, other tools require their specific instruction files (like `.cursorrules` or `CLAUDE.md`) to point back to the brain protocol. The `brain add-agent` command manages this mapping.

## Git Integration
- **Track**: `docs/context.md`, `docs/map.md`, and `AGENTS.md` (and agent-specific instruction files) should be committed to version control.
- **Ignore**: Add `graphify-out/` and `.brain/backups/` to `.gitignore`; they contain regenerable graph output and local upgrade recovery copies.
