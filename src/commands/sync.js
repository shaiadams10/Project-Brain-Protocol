'use strict';

const fs = require('fs');
const path = require('path');

/**
 * brain sync — Show diff report of what needs brain updates
 * 
 * More detailed than `brain check` — shows exactly what entries
 * need to be added/removed/updated in map.md.
 */

const IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', '.next', 'coverage',
  '__pycache__', '.venv', 'venv', 'graphify-out', '.DS_Store',
  '.cache', '.output', '.nuxt', '.svelte-kit', '.turbo',
  '.vercel', '.netlify', '.amplify', '.brain',
]);

const IGNORE_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb',
  '.DS_Store', 'Thumbs.db', 'desktop.ini',
]);

const SKIP_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.bmp', '.webp',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp4', '.mp3', '.wav', '.ogg', '.webm',
  '.zip', '.tar', '.gz', '.rar', '.7z',
  '.exe', '.dll', '.so', '.dylib',
  '.lock', '.lockb',
]);

function isKnownDotFile(name) {
  const known = [
    '.env', '.env.example', '.env.local', '.env.production',
    '.gitignore', '.npmrc', '.nvmrc', '.node-version',
    '.eslintrc.js', '.eslintrc.json', '.eslintrc.yml',
    '.prettierrc', '.prettierrc.json', '.prettierrc.yml',
    '.cursorrules', '.windsurfrules',
    '.dockerignore', '.editorconfig',
  ];
  return known.includes(name);
}

function scanProjectFiles(dir, rootDir) {
  const results = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      if (IGNORE_FILES.has(entry.name)) continue;
      if (entry.name.startsWith('.') && !isKnownDotFile(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (entry.isDirectory()) {
        results.push(...scanProjectFiles(fullPath, rootDir));
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (SKIP_EXTENSIONS.has(ext)) continue;
        results.push(relativePath);
      }
    }
  } catch (_) { /* skip */ }
  return results;
}

function parseMapEntries(content) {
  const entries = new Map();
  const lines = content.split('\n');
  for (const line of lines) {
    const match = line.match(/^\|\s*`([^`]+)`\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|/);
    if (match) {
      const filePath = match[1].trim();
      const purpose = match[2].trim();
      const lastUpdated = match[3].trim();
      if (filePath === 'File' || filePath.startsWith('---')) continue;
      entries.set(filePath, { purpose, lastUpdated });
    }
  }
  return entries;
}

function guessFilePurpose(relativePath) {
  const name = path.basename(relativePath).toLowerCase();
  const ext = path.extname(name);
  const dir = path.dirname(relativePath).toLowerCase();

  if (dir.includes('test')) return 'Test file';
  if (dir.includes('component')) return 'UI component';
  if (dir.includes('api') || dir.includes('route')) return 'API endpoint/route';
  if (dir.includes('util') || dir.includes('helper')) return 'Utility/helper functions';
  if (dir.includes('model')) return 'Data model';
  if (dir.includes('service')) return 'Service layer';
  if (dir.includes('middleware')) return 'Middleware';
  if (dir.includes('hook')) return 'Custom hook';
  if (dir.includes('style') || dir.includes('css')) return 'Styles';
  if (dir.includes('config')) return 'Configuration';

  const extGuess = {
    '.js': 'JavaScript module', '.ts': 'TypeScript module',
    '.jsx': 'React component', '.tsx': 'React component (TypeScript)',
    '.py': 'Python module', '.go': 'Go source file',
    '.css': 'Stylesheet', '.html': 'HTML page',
    '.json': 'JSON configuration', '.md': 'Documentation',
    '.yaml': 'YAML configuration', '.yml': 'YAML configuration',
  };
  return extGuess[ext] || 'Project file';
}

function today() {
  return new Date().toISOString().split('T')[0];
}

async function run(cwd, args) {
  const mapPath = path.join(cwd, 'docs', 'map.md');
  const contextPath = path.join(cwd, 'docs', 'context.md');

  if (!fs.existsSync(mapPath) || !fs.existsSync(contextPath)) {
    console.log('\n❌ Brain protocol not initialized. Run `brain init` first.\n');
    return 1;
  }

  const actualFiles = scanProjectFiles(cwd, cwd);
  const mapContent = fs.readFileSync(mapPath, 'utf8');
  const mapEntries = parseMapEntries(mapContent);

  const newFiles = [];
  const staleEntries = [];

  for (const file of actualFiles) {
    if (!mapEntries.has(file)) {
      newFiles.push(file);
    }
  }

  for (const [mappedFile] of mapEntries) {
    const fullCheck = path.join(cwd, mappedFile.replace(/\//g, path.sep));
    if (!fs.existsSync(fullCheck) && !actualFiles.includes(mappedFile)) {
      staleEntries.push(mappedFile);
    }
  }

  console.log('\n🧠 Brain Sync Report\n');

  if (newFiles.length === 0 && staleEntries.length === 0) {
    console.log('  ✅ docs/map.md is fully synced with the codebase.\n');
    console.log('  No changes needed.\n');
    return 0;
  }

  // Show entries to ADD
  if (newFiles.length > 0) {
    console.log(`  📝 ADD these ${newFiles.length} entries to docs/map.md:\n`);
    console.log('  | File | Purpose | Last Updated |');
    console.log('  |------|---------|--------------|');
    for (const f of newFiles) {
      const purpose = guessFilePurpose(f);
      console.log(`  | \`${f}\` | ${purpose} | ${today()} |`);
    }
    console.log('');
  }

  // Show entries to REMOVE
  if (staleEntries.length > 0) {
    console.log(`  🗑️  REMOVE these ${staleEntries.length} stale entries from docs/map.md:\n`);
    for (const f of staleEntries) {
      console.log(`  - \`${f}\` (file no longer exists)`);
    }
    console.log('');
  }

  // Suggested actions
  console.log('  ─────────────────────────────────────');
  console.log('  Copy the entries above into docs/map.md,');
  console.log('  adjust purpose descriptions as needed,');
  console.log('  then run `brain check` to verify.\n');

  return 1;
}

module.exports = { run };
