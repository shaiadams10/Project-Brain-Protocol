'use strict';

const fs = require('fs');
const path = require('path');

/**
 * brain check — The enforcement engine
 * 
 * Scans the file tree, compares against docs/map.md,
 * checks docs/context.md freshness, and computes complexity score.
 * 
 * Exit code 0 = healthy, 1 = needs update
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

/**
 * Recursively scan directory for source/doc/config files
 */
function scanProjectFiles(dir, rootDir) {
  const results = [];

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      if (IGNORE_FILES.has(entry.name)) continue;
      // Skip hidden files/dirs except known config files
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
  } catch (_) { /* permission error, skip */ }

  return results;
}

/**
 * Check if a dot-file is a known config file we should track
 */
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

/**
 * Parse map.md to extract file entries
 */
function parseMapEntries(content) {
  const entries = new Map();
  const lines = content.split('\n');

  for (const line of lines) {
    // Match table rows: | `path` | purpose | date |
    const match = line.match(/^\|\s*`([^`]+)`\s*\|\s*([^|]+)\s*\|\s*([^|]+)\s*\|/);
    if (match) {
      const filePath = match[1].trim();
      const purpose = match[2].trim();
      const lastUpdated = match[3].trim();

      // Skip header rows
      if (filePath === 'File' || filePath.startsWith('---')) continue;

      entries.set(filePath, { purpose, lastUpdated });
    }
  }

  return entries;
}

/**
 * Parse context.md to count recent change entries and get last update date
 */
function parseContextInfo(content) {
  const entries = [];
  const lines = content.split('\n');

  for (const line of lines) {
    // Match "### YYYY-MM-DD — Summary" or "### date — Summary"
    const match = line.match(/^###\s+(\S+)\s*—\s*(.+)/);
    if (match) {
      entries.push({ date: match[1], summary: match[2].trim() });
    }
  }

  return {
    entryCount: entries.length,
    lastEntry: entries.length > 0 ? entries[0] : null,
    entries,
  };
}

/**
 * Detect the generic description created by unattended initialization.
 */
function hasGenericProjectDescription(content) {
  const heading = content.match(/^#\s+(.+?)\s*$/m);
  const description = content.match(/^>\s+(.+?)\s*$/m);

  if (!heading || !description) return false;
  return description[1].trim().toLowerCase() ===
    `${heading[1].trim()} project`.toLowerCase();
}

function getProtocolVersionStatus(content) {
  let availableVersion = '';
  try {
    availableVersion = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '..', '..', 'package.json'), 'utf8')
    ).version;
  } catch (_) { /* leave unknown */ }

  const marker = content.match(
    /<!-- project-brain-protocol:start version=([^\s>]+) -->/
  );
  return {
    installedVersion: marker ? marker[1] : '',
    availableVersion,
    needsUpgrade: Boolean(availableVersion) &&
      (!marker || marker[1] !== availableVersion),
  };
}

/**
 * Count cross-file imports in source files (simple regex, first 100 lines only)
 */
function countImports(rootDir, files) {
  let totalImports = 0;
  const importPatterns = [
    /\bimport\s+.+\s+from\s+['"]/,    // ES module import
    /\brequire\s*\(\s*['"]/,            // CommonJS require
    /\bfrom\s+\S+\s+import\b/,          // Python import
  ];

  for (const relPath of files) {
    const ext = path.extname(relPath).toLowerCase();
    if (!['.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs', '.py', '.go', '.rs'].includes(ext)) continue;

    try {
      const fullPath = path.join(rootDir, relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n').slice(0, 100); // First 100 lines only

      for (const line of lines) {
        for (const pattern of importPatterns) {
          if (pattern.test(line)) {
            totalImports++;
            break;
          }
        }
      }
    } catch (_) { /* skip unreadable files */ }
  }

  return totalImports;
}

/**
 * Compute complexity score
 */
function computeComplexity(rootDir, files) {
  // Signal 1: Cross-file imports
  const imports = countImports(rootDir, files);

  // Signal 2: Tech diversity (unique extensions)
  const extensions = new Set(files.map(f => path.extname(f).toLowerCase()).filter(e => e));

  // Signal 3: Directory depth
  let maxDepth = 0;
  for (const f of files) {
    const depth = f.split('/').length - 1;
    if (depth > maxDepth) maxDepth = depth;
  }

  // Signal 4: Config file count
  const configFiles = [
    'package.json', 'tsconfig.json', 'docker-compose.yml', 'docker-compose.yaml',
    'dockerfile', '.env', '.env.example', 'webpack.config.js', 'vite.config.ts',
    'vite.config.js', 'next.config.js', 'next.config.mjs', 'jest.config.js',
    'vitest.config.ts', '.eslintrc.js', '.eslintrc.json', 'eslint.config.js',
    '.prettierrc', 'tailwind.config.js', 'tailwind.config.ts', 'postcss.config.js',
    'pyproject.toml', 'requirements.txt', 'go.mod', 'cargo.toml',
    'makefile', 'rakefile', 'gemfile',
  ];
  const configs = files.filter(f => configFiles.includes(path.basename(f).toLowerCase())).length;

  // Weighted score
  const score = Math.round(
    imports * 0.4 +
    extensions.size * 0.2 +
    maxDepth * 0.2 +
    configs * 0.2
  );

  const THRESHOLD = 15;

  return {
    score,
    imports,
    extensions: extensions.size,
    depth: maxDepth,
    configs,
    shouldSuggestGraphify: score > THRESHOLD,
  };
}

/**
 * Main check command
 */
async function run(cwd, args) {
  const contextPath = path.join(cwd, 'docs', 'context.md');
  const mapPath = path.join(cwd, 'docs', 'map.md');
  const agentsPath = path.join(cwd, 'AGENTS.md');

  // Verify brain exists
  if (!fs.existsSync(contextPath) || !fs.existsSync(mapPath)) {
    console.log('\n❌ Brain protocol not initialized in this directory.');
    console.log('   Run `brain init` first.\n');
    return 1;
  }

  // Scan actual file tree
  const actualFiles = scanProjectFiles(cwd, cwd);

  // Parse map.md
  const mapContent = fs.readFileSync(mapPath, 'utf8');
  const mapEntries = parseMapEntries(mapContent);

  // Parse context.md
  const contextContent = fs.readFileSync(contextPath, 'utf8');
  const contextInfo = parseContextInfo(contextContent);

  // Check AGENTS.md
  const agentsExists = fs.existsSync(agentsPath);
  const agentsContent = agentsExists
    ? fs.readFileSync(agentsPath, 'utf8')
    : '';
  const agentsHasGenericDescription = agentsExists &&
    hasGenericProjectDescription(agentsContent);
  const protocolVersion = agentsExists
    ? getProtocolVersionStatus(agentsContent)
    : null;

  // Compare: find files not in map, and map entries that no longer exist
  const newFiles = [];        // In filesystem, not in map
  const staleEntries = [];    // In map, not in filesystem
  const trackedFiles = [];    // In both

  for (const file of actualFiles) {
    if (mapEntries.has(file)) {
      trackedFiles.push(file);
    } else {
      newFiles.push(file);
    }
  }

  for (const [mappedFile] of mapEntries) {
    if (!actualFiles.includes(mappedFile)) {
      // Check if it's a brain file (they might be in a parent dir)
      const fullCheck = path.join(cwd, mappedFile.replace(/\//g, path.sep));
      if (!fs.existsSync(fullCheck)) {
        staleEntries.push(mappedFile);
      }
    }
  }

  // Compute complexity (passive — cheap)
  const complexity = computeComplexity(cwd, actualFiles);
  const graphifyExists = fs.existsSync(path.join(cwd, 'graphify-out'));

  // Build report
  let hasIssues = false;

  console.log('\n🧠 Brain Health Report\n');

  // AGENTS.md status
  if (agentsExists) {
    console.log('  ✅ AGENTS.md — present');
    if (agentsHasGenericDescription) {
      console.log('  ⚠️  AGENTS.md — project description is still generic; update it when the project purpose is known');
    }
    if (protocolVersion.needsUpgrade) {
      const installed = protocolVersion.installedVersion || 'legacy/unversioned';
      console.log(`  ⚠️  AGENTS.md — protocol ${installed}; v${protocolVersion.availableVersion} available via \`brain upgrade\``);
    }
  } else {
    console.log('  ❌ AGENTS.md — missing!');
    hasIssues = true;
  }

  // map.md status
  if (newFiles.length === 0 && staleEntries.length === 0) {
    console.log(`  ✅ docs/map.md — ${mapEntries.size} files tracked, all synced`);
  } else {
    hasIssues = true;
    if (newFiles.length > 0) {
      console.log(`  ❌ docs/map.md — ${newFiles.length} new file(s) not in map:`);
      for (const f of newFiles.slice(0, 10)) {
        console.log(`     + ${f}`);
      }
      if (newFiles.length > 10) {
        console.log(`     ... and ${newFiles.length - 10} more`);
      }
    }
    if (staleEntries.length > 0) {
      console.log(`  ❌ docs/map.md — ${staleEntries.length} stale entry/entries (files no longer exist):`);
      for (const f of staleEntries.slice(0, 10)) {
        console.log(`     - ${f}`);
      }
      if (staleEntries.length > 10) {
        console.log(`     ... and ${staleEntries.length - 10} more`);
      }
    }
  }

  // context.md status
  if (contextInfo.entryCount === 0) {
    console.log('  ⚠️  docs/context.md — no change entries yet');
    hasIssues = true;
  } else if (contextInfo.entryCount > 10) {
    console.log(`  ⚠️  docs/context.md — ${contextInfo.entryCount} entries (max 10 recommended, compress oldest to History Summary)`);
    hasIssues = true;
  } else {
    console.log(`  ✅ docs/context.md — ${contextInfo.entryCount} entries, last: "${contextInfo.lastEntry?.summary || 'N/A'}"`);
  }

  // Complexity / Graphify suggestion
  if (complexity.shouldSuggestGraphify && !graphifyExists) {
    console.log(`\n  💡 Project complexity: ${complexity.score} (${complexity.imports} cross-imports, ${complexity.extensions} tech layers, depth ${complexity.depth})`);
    console.log('     Consider running `brain graphify` for a knowledge graph map.');
  }

  // Final verdict
  console.log('');
  if (hasIssues) {
    console.log('  ⚠️  BRAIN NEEDS UPDATE — fix the issues above, then run `brain check` again.\n');
    return 1;
  } else {
    console.log('  ✅ BRAIN IS HEALTHY — all files tracked and up to date.\n');
    return 0;
  }
}

module.exports = { run };
