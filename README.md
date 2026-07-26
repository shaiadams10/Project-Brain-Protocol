# 🧠 Project Brain Protocol

> Lightweight, cross-agent second-brain protocol for vibe-coded projects.  
> Automatically maintained by AI coding agents. No file goes stale.

[![npm version](https://img.shields.io/npm/v/project-brain-protocol)](https://www.npmjs.com/package/project-brain-protocol)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

---

## Why?

When you **vibe code** and jump between AI agents (Cursor, Claude Code, Copilot, Antigravity, Codex...), context gets lost. Each new session starts blind. Docs go stale. Nobody remembers what changed last time.

**Project Brain Protocol** solves this with:
- **3 lightweight files** that keep full project context (~500-1500 tokens)
- **A CLI enforcer** (`brain check`) that prevents files from going stale
- **Cross-agent compatibility** — works with 8+ AI coding tools
- **Zero manual maintenance** — agents auto-update the brain as they work

## Quick Start

```bash
# Install globally
npm install -g project-brain-protocol

# Initialize in any project
cd your-project
brain init

# Check brain health after making changes
brain check

# See brain dashboard
brain status
```

## How It Works

### The 3 Brain Files

```
your-project/
├── AGENTS.md           ← Protocol rules + project identity (read by all agents)
├── docs/
│   ├── context.md      ← Living state: recent changes, next steps, known issues
│   └── map.md          ← File manifest: what every file does + last updated
```

| File | Purpose | Token Cost |
|------|---------|-----------|
| `AGENTS.md` | Protocol rules, build commands, conventions | ~200-500 tokens |
| `docs/context.md` | Rolling window of recent changes (max 10) | ~300-800 tokens |
| `docs/map.md` | File manifest with purpose + timestamp | ~200-500 tokens |

**Total: ~500-1500 tokens per session start.** Compare to Cline Memory Bank's 5-15k tokens.

### The Protocol Flow

```
┌─────────────────────────────────────────────┐
│  1. PRE-FLIGHT                              │
│     Agent reads context.md + map.md         │
│     (~500-1500 tokens, full project context) │
├─────────────────────────────────────────────┤
│  2. WORK                                    │
│     Agent codes, fixes, refactors           │
├─────────────────────────────────────────────┤
│  3. POST-FLIGHT                             │
│     Agent runs `brain check`                │
│     If stale → updates brain files          │
│     Task NOT complete until check passes    │
├─────────────────────────────────────────────┤
│  4. CHECKPOINT                              │
│     After feature/fix: add context entry    │
│     If >10 entries: compress oldest         │
└─────────────────────────────────────────────┘
```

### Anti-Staleness Enforcement

The `brain check` CLI command is the enforcement engine:

```bash
$ brain check

🧠 Brain Health Report

  ✅ AGENTS.md — present
  ❌ docs/map.md — 2 new files not in map (src/utils.ts, src/types.ts)
  ⚠️  docs/context.md — last updated 3 changes ago
  💡 Project complexity: 18 (12 cross-imports, 3 tech layers). Consider `brain graphify`.

  ⚠️  BRAIN NEEDS UPDATE — fix the issues above, then run `brain check` again.
```

AGENTS.md instructs every agent: *"Run `brain check` after ANY change. Do NOT consider your task complete until it passes."*

## CLI Reference

| Command | Description |
|---------|-------------|
| `brain init` | Initialize brain protocol (smart scan + MCQ questions) |
| `brain check` | Check brain health, detect stale files (exit code 0/1) |
| `brain sync` | Show detailed diff of what needs updating |
| `brain status` | Dashboard: files, sizes, agent configs, recent changes |
| `brain add-agent <name>` | Add config for a specific AI coding agent |
| `brain add-agent --list` | List all supported agents |
| `brain graphify` | Integrate Graphify knowledge graph |
| `brain help` | Show help |
| `brain version` | Show version |

## Cross-Agent Support

Works with all major AI coding tools:

| Agent | Config File | Setup |
|-------|------------|-------|
| **Antigravity** | `AGENTS.md` | Default — no extra setup |
| **Codex** | `AGENTS.md` | Default — no extra setup |
| **Claude Code** | `CLAUDE.md` | `brain add-agent claude-code` |
| **Cursor** | `.cursorrules` | `brain add-agent cursor` |
| **Windsurf** | `.windsurfrules` | `brain add-agent windsurf` |
| **GitHub Copilot** | `.github/copilot-instructions.md` | `brain add-agent copilot` |
| **Aider** | `CONVENTIONS.md` | `brain add-agent aider` |
| **Hermes** | `AGENTS.md` | Default — no extra setup |

## Graphify Integration

For larger projects, [Graphify](https://github.com/stacklok/graphify) creates a knowledge graph of your codebase using tree-sitter (zero API calls, all local).

The `brain check` command passively monitors project complexity. When it detects your project has grown complex (cross-file imports, multiple tech layers, deep nesting), it suggests:

```
💡 Project complexity: moderate. Consider running `brain graphify`.
```

Run `brain graphify` to generate the knowledge graph. The output links automatically into `docs/map.md`.

## Antigravity Skill

If you use Google Antigravity, install as a skill for auto-loading:

```bash
# Copy the skill folder to your Antigravity skills directory
cp -r skill/ ~/.gemini/config/skills/project-brain-protocol/
```

The skill auto-activates when it detects `docs/context.md` and `docs/map.md` in a project.

## Design Philosophy

1. **Lightweight** — 3 files, ~1000 tokens total. No bloat.
2. **Automatic** — Agents maintain it. You don't.
3. **Cross-agent** — Works everywhere. Switch tools freely.
4. **No staleness** — CLI enforcer catches drift immediately.
5. **Zero dependencies** — Pure Node.js. Nothing to audit.

## License

MIT
