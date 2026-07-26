# Agents Guide (AGENTS-GUIDE.md)

This guide details how to integrate the Brain Protocol with various AI coding agents.

The core Brain Protocol is designed to be agent-agnostic, but different tools look for their custom instructions in different files. You can configure your project for any of the supported agents using the `brain add-agent` CLI command.

## Keeping integrations current

After updating the `brain` CLI, run `brain upgrade` to preview project-level protocol
changes and `brain upgrade --apply` to apply a recognized migration. The upgrade
refreshes agent-specific files only when they retain the Project Brain Protocol
auto-generated marker. Custom or unmarked agent instruction files are preserved.

## 1. Google Antigravity (Default)
Google Antigravity natively looks for `AGENTS.md` or loads local skills if configured.
- **Config File**: `AGENTS.md` (and/or `skill/SKILL.md`)
- **Setup Command**: N/A (Supported out of the box with `brain init`)
- **Notes**: Automatically respects `AGENTS.md`. If the Antigravity skill is installed, the agent will strictly follow the Brain Protocol lifecycle.

## 2. OpenAI Codex (Default)
OpenAI Codex natively reads `AGENTS.md`.
- **Config File**: `AGENTS.md`
- **Setup Command**: N/A (Supported out of the box with `brain init`)
- **Notes**: Similar to Antigravity, no extra configuration needed.

## 3. Anthropic Claude Code
Claude Code looks for specific rule files like `CLAUDE.md`.
- **Config File**: `CLAUDE.md`
- **Setup Command**: `brain add-agent claude-code`
- **Notes**: The command generates a `CLAUDE.md` that directs Claude to always read `docs/context.md` and `docs/map.md` before beginning work.

## 4. Cursor IDE
Cursor looks for project-specific rules in `.cursorrules`.
- **Config File**: `.cursorrules`
- **Setup Command**: `brain add-agent cursor`
- **Notes**: `.cursorrules` will be populated with the Brain Protocol lifecycle rules and directives to run `brain check`.

## 5. Windsurf IDE
Windsurf looks for `.windsurfrules`.
- **Config File**: `.windsurfrules`
- **Setup Command**: `brain add-agent windsurf`
- **Notes**: Informs the Windsurf agent to utilize the project context files.

## 6. GitHub Copilot
GitHub Copilot Workspace or Chat utilizes a specific markdown file for instructions.
- **Config File**: `.github/copilot-instructions.md`
- **Setup Command**: `brain add-agent copilot`
- **Notes**: Automatically creates the `.github` directory if it doesn't exist and points Copilot to the Brain Protocol.

## 7. Aider
Aider looks for a `CONVENTIONS.md` file by default.
- **Config File**: `CONVENTIONS.md`
- **Setup Command**: `brain add-agent aider`
- **Notes**: Connects Aider's session context with the broader Brain Protocol.

## 8. Hermes Agent
- **Config File**: Setup dependent on Hermes implementation.
- **Setup Command**: `brain add-agent hermes`
- **Notes**: Configures Hermes to follow the Brain Protocol check and sync cycles.
