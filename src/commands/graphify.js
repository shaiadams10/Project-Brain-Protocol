'use strict';

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * brain graphify — Integrate Graphify knowledge graph
 * 
 * Checks if Graphify is installed, provides install instructions
 * if not, and runs it if available.
 */

/**
 * Check if a command is available
 */
function commandExists(cmd) {
  try {
    const isWindows = process.platform === 'win32';
    const checkCmd = isWindows ? `where ${cmd}` : `which ${cmd}`;
    execSync(checkCmd, { stdio: 'pipe' });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(cwd, args) {
  const graphifyOutPath = path.join(cwd, 'graphify-out');

  console.log('\n🧠 Brain × Graphify Integration\n');

  // Check if Graphify is already generated
  if (fs.existsSync(graphifyOutPath)) {
    const reportPath = path.join(graphifyOutPath, 'GRAPH_REPORT.md');
    const htmlPath = path.join(graphifyOutPath, 'graph.html');

    console.log('  📊 Graphify output detected!\n');
    if (fs.existsSync(reportPath)) console.log('     Report: graphify-out/GRAPH_REPORT.md');
    if (fs.existsSync(htmlPath)) console.log('     Graph:  graphify-out/graph.html');

    if (args.includes('--refresh') || args.includes('-r')) {
      console.log('\n  🔄 Refreshing Graphify output...\n');
    } else {
      console.log('\n  Run `brain graphify --refresh` to regenerate.\n');
      return 0;
    }
  }

  // Check if Graphify CLI is installed
  const hasGraphify = commandExists('graphify');

  if (!hasGraphify) {
    console.log('  ⚠️  Graphify is not installed.\n');
    console.log('  Graphify creates a knowledge graph of your codebase,');
    console.log('  reducing AI agent token consumption by up to 70x.\n');
    console.log('  📦 Install instructions:\n');

    if (commandExists('uv')) {
      console.log('     uv tool install graphifyy');
    } else if (commandExists('pipx')) {
      console.log('     pipx install graphifyy');
    } else {
      console.log('     # Option 1: Install uv first (recommended)');
      console.log('     # See: https://docs.astral.sh/uv/');
      console.log('     uv tool install graphifyy\n');
      console.log('     # Option 2: Using pipx');
      console.log('     pip install pipx');
      console.log('     pipx install graphifyy');
    }

    console.log('\n  After installing, run `brain graphify` again.\n');
    return 0;
  }

  // Run Graphify
  console.log('  🔄 Running Graphify...\n');

  try {
    execSync('graphify .', {
      cwd,
      stdio: 'inherit',
    });

    // Update docs/map.md with Graphify info
    const mapPath = path.join(cwd, 'docs', 'map.md');
    if (fs.existsSync(mapPath)) {
      let mapContent = fs.readFileSync(mapPath, 'utf8');

      // Replace the Graphify section
      const graphifySection = `## Graphify

Status: ✅ Active — Knowledge graph generated.

- Report: [graphify-out/GRAPH_REPORT.md](graphify-out/GRAPH_REPORT.md)
- Interactive Graph: [graphify-out/graph.html](graphify-out/graph.html)
- Data: [graphify-out/graph.json](graphify-out/graph.json)

Last generated: ${new Date().toISOString().split('T')[0]}

> For architectural context, reference the GRAPH_REPORT.md.
> Open graph.html in a browser for interactive visualization.
`;

      // Replace existing Graphify section
      const graphifyRegex = /## Graphify[\s\S]*$/;
      if (graphifyRegex.test(mapContent)) {
        mapContent = mapContent.replace(graphifyRegex, graphifySection);
      } else {
        mapContent += '\n' + graphifySection;
      }

      fs.writeFileSync(mapPath, mapContent, 'utf8');
      console.log('\n  ✅ Updated docs/map.md with Graphify info.');
    }

    console.log('\n  ✅ Graphify knowledge graph generated!');
    console.log('     Open graphify-out/graph.html in your browser to explore.\n');

    return 0;
  } catch (err) {
    console.error('\n  ❌ Graphify failed:', err.message);
    console.error('     Try running `graphify .` manually to see full error.\n');
    return 1;
  }
}

module.exports = { run };
