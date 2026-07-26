#!/usr/bin/env node

/**
 * Project Brain Protocol CLI
 * 
 * Lightweight, cross-agent second-brain protocol for vibe-coded projects.
 * Automatically maintained by AI coding agents.
 * 
 * Commands:
 *   brain init          - Initialize brain protocol in current directory
 *   brain check         - Check brain health and detect stale files
 *   brain sync          - Show diff report of what needs updating
 *   brain status        - Quick dashboard of brain state
 *   brain upgrade       - Safely upgrade project protocol instructions
 *   brain add-agent     - Add agent-specific config files
 *   brain graphify      - Integrate Graphify knowledge graph
 *   brain help          - Show help
 *   brain version       - Show version
 */

'use strict';

const path = require('path');
const fs = require('fs');

// Resolve package root (where templates/ lives)
const PACKAGE_ROOT = path.resolve(__dirname, '..');
const VERSION = JSON.parse(
  fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8')
).version;

const COMMANDS = {
  init: {
    description: 'Initialize brain protocol in current directory',
    module: '../src/commands/init',
  },
  check: {
    description: 'Check brain health and detect stale files',
    module: '../src/commands/check',
  },
  sync: {
    description: 'Show diff report of what needs brain updates',
    module: '../src/commands/sync',
  },
  status: {
    description: 'Quick dashboard of brain state',
    module: '../src/commands/status',
  },
  upgrade: {
    description: 'Preview or apply project protocol upgrades',
    module: '../src/commands/upgrade',
  },
  'add-agent': {
    description: 'Add agent-specific config (e.g., brain add-agent cursor)',
    module: '../src/commands/add-agent',
  },
  graphify: {
    description: 'Integrate Graphify knowledge graph',
    module: '../src/commands/graphify',
  },
};

function printHelp() {
  console.log(`
🧠 Project Brain Protocol v${VERSION}
   Lightweight second-brain for AI-coded projects.

Usage: brain <command> [options]

Commands:`);

  for (const [name, cmd] of Object.entries(COMMANDS)) {
    console.log(`  ${name.padEnd(14)} ${cmd.description}`);
  }

  console.log(`  ${'help'.padEnd(14)} Show this help message`);
  console.log(`  ${'version'.padEnd(14)} Show version`);
  console.log(`
Examples:
  brain init              Initialize brain in current project
  brain upgrade           Preview a protocol upgrade
  brain upgrade --apply   Apply a protocol upgrade safely
  brain check             Verify brain files are in sync
  brain add-agent cursor  Add Cursor IDE config
  brain status            Show brain dashboard
`);
}

function printVersion() {
  console.log(`project-brain-protocol v${VERSION}`);
}

async function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const commandArgs = args.slice(1);

  if (!command || command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    process.exit(0);
  }

  if (command === 'version' || command === '--version' || command === '-v') {
    printVersion();
    process.exit(0);
  }

  if (!COMMANDS[command]) {
    console.error(`❌ Unknown command: "${command}"\n`);
    printHelp();
    process.exit(1);
  }

  try {
    const commandModule = require(COMMANDS[command].module);
    const exitCode = await commandModule.run(process.cwd(), commandArgs);
    process.exit(exitCode || 0);
  } catch (error) {
    console.error(`\n❌ Error running "${command}":`, error.message);
    if (process.env.DEBUG) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
