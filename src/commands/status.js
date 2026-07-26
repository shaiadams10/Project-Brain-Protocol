'use strict';

const fs = require('fs');
const path = require('path');

/**
 * brain status — Quick dashboard of brain state
 */

function parseMapEntries(content) {
  let count = 0;
  const lines = content.split('\n');
  for (const line of lines) {
    const match = line.match(/^\|\s*`([^`]+)`\s*\|/);
    if (match && match[1] !== 'File' && !match[1].startsWith('---')) {
      count++;
    }
  }
  return count;
}

function parseContextInfo(content) {
  const entries = [];
  const lines = content.split('\n');
  for (const line of lines) {
    const match = line.match(/^###\s+(\S+)\s*—\s*(.+)/);
    if (match) {
      entries.push({ date: match[1], summary: match[2].trim() });
    }
  }
  return entries;
}

function getFileAge(filePath) {
  try {
    const stat = fs.statSync(filePath);
    const now = Date.now();
    const diff = now - stat.mtime.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'just now';
  } catch (_) {
    return 'unknown';
  }
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function run(cwd, args) {
  const agentsPath = path.join(cwd, 'AGENTS.md');
  const contextPath = path.join(cwd, 'docs', 'context.md');
  const mapPath = path.join(cwd, 'docs', 'map.md');
  const graphifyPath = path.join(cwd, 'graphify-out');

  if (!fs.existsSync(contextPath) || !fs.existsSync(mapPath)) {
    console.log('\n❌ Brain protocol not initialized. Run `brain init` first.\n');
    return 1;
  }

  console.log('\n🧠 Brain Status Dashboard\n');
  console.log('  ═══════════════════════════════════════\n');

  // Brain files
  console.log('  📁 Brain Files:\n');

  // AGENTS.md
  if (fs.existsSync(agentsPath)) {
    const stat = fs.statSync(agentsPath);
    console.log(`     AGENTS.md        ✅  ${formatFileSize(stat.size)}  (${getFileAge(agentsPath)})`);
  } else {
    console.log('     AGENTS.md        ❌  missing');
  }

  // context.md
  if (fs.existsSync(contextPath)) {
    const stat = fs.statSync(contextPath);
    const content = fs.readFileSync(contextPath, 'utf8');
    const entries = parseContextInfo(content);
    console.log(`     docs/context.md  ✅  ${formatFileSize(stat.size)}  (${getFileAge(contextPath)})  ${entries.length} entries`);
  }

  // map.md
  if (fs.existsSync(mapPath)) {
    const stat = fs.statSync(mapPath);
    const content = fs.readFileSync(mapPath, 'utf8');
    const fileCount = parseMapEntries(content);
    console.log(`     docs/map.md      ✅  ${formatFileSize(stat.size)}  (${getFileAge(mapPath)})  ${fileCount} files tracked`);
  }

  // Graphify
  console.log('');
  if (fs.existsSync(graphifyPath)) {
    const reportPath = path.join(graphifyPath, 'GRAPH_REPORT.md');
    const htmlPath = path.join(graphifyPath, 'graph.html');
    console.log('  📊 Graphify: ✅ Active');
    if (fs.existsSync(reportPath)) console.log(`     Report: graphify-out/GRAPH_REPORT.md (${getFileAge(reportPath)})`);
    if (fs.existsSync(htmlPath)) console.log(`     Graph:  graphify-out/graph.html (${getFileAge(htmlPath)})`);
  } else {
    console.log('  📊 Graphify: Not activated');
  }

  // Agent configs
  console.log('\n  🤖 Agent Configs:\n');
  const agentFiles = [
    { path: 'AGENTS.md', name: 'Antigravity / Codex / Hermes' },
    { path: 'CLAUDE.md', name: 'Claude Code' },
    { path: '.cursorrules', name: 'Cursor IDE' },
    { path: '.windsurfrules', name: 'Windsurf IDE' },
    { path: '.github/copilot-instructions.md', name: 'GitHub Copilot' },
    { path: 'CONVENTIONS.md', name: 'Aider CLI' },
  ];

  for (const agent of agentFiles) {
    const fullPath = path.join(cwd, agent.path);
    if (fs.existsSync(fullPath)) {
      console.log(`     ✅ ${agent.name.padEnd(30)} (${agent.path})`);
    }
  }

  // Recent context entries
  const contextContent = fs.readFileSync(contextPath, 'utf8');
  const contextEntries = parseContextInfo(contextContent);

  if (contextEntries.length > 0) {
    console.log('\n  📋 Recent Changes:\n');
    const showCount = Math.min(contextEntries.length, 5);
    for (let i = 0; i < showCount; i++) {
      const entry = contextEntries[i];
      console.log(`     ${entry.date} — ${entry.summary}`);
    }
    if (contextEntries.length > showCount) {
      console.log(`     ... and ${contextEntries.length - showCount} more`);
    }
  }

  console.log('\n  ═══════════════════════════════════════');
  console.log('  Run `brain check` for detailed health report.\n');

  return 0;
}

module.exports = { run };
