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

## AGENTS.md Spec
This file instructs agents to respect the Brain Protocol.
- **Format**: Markdown
- **Required Sections**: 
  - Welcome / Protocol intro
  - Core files instructions
  - Rules (read before change, update after change)
- **Placement**: Project root or `.github/` folder depending on the system.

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
- **Ignore**: Add `graphify-out/` to `.gitignore` as it contains generated dependency reports that can be recreated dynamically.
