'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

/**
 * brain init — Initialize brain protocol in a project directory
 * 
 * Smart scan for existing projects + MCQ-style questions for ambiguity.
 * Generates: AGENTS.md, docs/context.md, docs/map.md
 * Default agent configs: Antigravity + Codex
 * 
 * Flags: --yes / -y  — accept all defaults (non-interactive mode)
 */

/**
 * Ask a multiple-choice question in the terminal
 * @param {string} question - The question text
 * @param {string[]} options - Array of options
 * @param {number} defaultIndex - Default option index (0-based)
 * @returns {Promise<number>} Selected option index
 */
function askMCQ(question, options, defaultIndex = 0) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    console.log(`\n${question}`);
    options.forEach((opt, i) => {
      const marker = i === defaultIndex ? '→' : ' ';
      console.log(`  ${marker} ${i + 1}. ${opt}`);
    });

    rl.question(`\nSelect [1-${options.length}] (default: ${defaultIndex + 1}): `, (answer) => {
      rl.close();
      const selected = answer.trim();
      if (!selected) return resolve(defaultIndex);
      const num = parseInt(selected, 10);
      if (num >= 1 && num <= options.length) return resolve(num - 1);
      return resolve(defaultIndex);
    });
  });
}

/**
 * Ask for text input
 * @param {string} question - The question text
 * @param {string} defaultValue - Default value
 * @returns {Promise<string>}
 */
function askText(question, defaultValue = '') {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    const prompt = defaultValue ? `${question} (${defaultValue}): ` : `${question}: `;
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim() || defaultValue);
    });
  });
}

/**
 * Ask for required text input, repeating until the user gives a useful answer
 * @param {string} question - The question text
 * @returns {Promise<string>}
 */
async function askRequiredText(question) {
  while (true) {
    const answer = await askText(question, '');
    if (answer) return answer;
    console.log('   Please enter a brief description so the project context is not left generic.');
  }
}

/**
 * Auto-detect tech stack from existing files
 */
function detectTechStackFromFiles(rootDir, files) {
  const languages = new Set();
  const frameworks = new Set();
  const tools = new Set();
  let packageManager = '';

  // Check file extensions
  const extMap = {
    '.js': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
    '.ts': 'TypeScript', '.tsx': 'TypeScript',
    '.jsx': 'JavaScript',
    '.py': 'Python',
    '.go': 'Go',
    '.rs': 'Rust',
    '.java': 'Java',
    '.cs': 'C#',
    '.rb': 'Ruby',
    '.php': 'PHP',
    '.swift': 'Swift',
    '.kt': 'Kotlin',
    '.dart': 'Dart',
    '.vue': 'Vue.js',
    '.svelte': 'Svelte',
  };

  for (const file of files) {
    const ext = path.extname(file.relativePath).toLowerCase();
    if (extMap[ext]) languages.add(extMap[ext]);
    if (ext === '.vue') frameworks.add('Vue.js');
    if (ext === '.svelte') frameworks.add('Svelte');
  }

  // Check config files for frameworks and tools
  const fileNames = files.map(f => path.basename(f.relativePath).toLowerCase());
  const relPaths = files.map(f => f.relativePath.toLowerCase());

  // Package managers
  if (fileNames.includes('package.json')) {
    packageManager = 'npm';
    if (fileNames.includes('yarn.lock')) packageManager = 'yarn';
    if (fileNames.includes('pnpm-lock.yaml')) packageManager = 'pnpm';
    if (fileNames.includes('bun.lockb')) packageManager = 'bun';

    // Try to read package.json for framework detection
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
      const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (allDeps['next']) frameworks.add('Next.js');
      if (allDeps['react']) frameworks.add('React');
      if (allDeps['vue']) frameworks.add('Vue.js');
      if (allDeps['svelte']) frameworks.add('Svelte');
      if (allDeps['express']) frameworks.add('Express');
      if (allDeps['fastify']) frameworks.add('Fastify');
      if (allDeps['nestjs'] || allDeps['@nestjs/core']) frameworks.add('NestJS');
      if (allDeps['nuxt']) frameworks.add('Nuxt');
      if (allDeps['angular'] || allDeps['@angular/core']) frameworks.add('Angular');
      if (allDeps['vite']) tools.add('Vite');
      if (allDeps['webpack']) tools.add('Webpack');
      if (allDeps['tailwindcss']) tools.add('Tailwind CSS');
      if (allDeps['prisma'] || allDeps['@prisma/client']) tools.add('Prisma');
      if (allDeps['typescript']) languages.add('TypeScript');
    } catch (_) { /* ignore */ }
  }

  if (fileNames.includes('requirements.txt') || fileNames.includes('pyproject.toml') || fileNames.includes('pipfile')) {
    languages.add('Python');
    packageManager = packageManager || 'pip';
  }
  if (fileNames.includes('go.mod')) { languages.add('Go'); packageManager = packageManager || 'go modules'; }
  if (fileNames.includes('cargo.toml')) { languages.add('Rust'); packageManager = packageManager || 'cargo'; }
  if (fileNames.includes('pom.xml') || fileNames.includes('build.gradle')) { languages.add('Java'); packageManager = packageManager || 'maven/gradle'; }

  // Tools
  if (fileNames.includes('dockerfile') || fileNames.includes('docker-compose.yml') || fileNames.includes('docker-compose.yaml')) tools.add('Docker');
  if (fileNames.includes('.eslintrc.js') || fileNames.includes('.eslintrc.json') || fileNames.includes('eslint.config.js')) tools.add('ESLint');
  if (fileNames.includes('.prettierrc') || fileNames.includes('.prettierrc.json')) tools.add('Prettier');
  if (fileNames.includes('jest.config.js') || fileNames.includes('jest.config.ts')) tools.add('Jest');
  if (fileNames.includes('vitest.config.ts') || fileNames.includes('vitest.config.js')) tools.add('Vitest');
  if (fileNames.includes('tsconfig.json')) languages.add('TypeScript');

  return {
    languages: [...languages],
    frameworks: [...frameworks],
    tools: [...tools],
    packageManager: packageManager || 'none',
  };
}

/**
 * Detect project name from existing files or directory name
 */
function detectProjectName(rootDir) {
  // Try package.json
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    if (pkg.name) return pkg.name;
  } catch (_) { /* ignore */ }

  // Try pyproject.toml (simple regex, not a full parser)
  try {
    const pyproject = fs.readFileSync(path.join(rootDir, 'pyproject.toml'), 'utf8');
    const match = pyproject.match(/name\s*=\s*"([^"]+)"/);
    if (match) return match[1];
  } catch (_) { /* ignore */ }

  // Fall back to directory name
  return path.basename(rootDir);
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
 * Determine whether the folder already contains any project content.
 * Version-control and operating-system metadata do not make a folder a project.
 */
function hasProjectContent(rootDir) {
  const metadataEntries = new Set(['.git', '.DS_Store', 'Thumbs.db', 'desktop.ini']);

  try {
    return fs.readdirSync(rootDir, { withFileTypes: true })
      .some(entry => !metadataEntries.has(entry.name));
  } catch (_) {
    return false;
  }
}

/**
 * Scan directory for files (simple recursive scan)
 */
function scanFiles(dir, rootDir, ignore) {
  const results = [];
  const defaultIgnore = [
    'node_modules', '.git', 'dist', 'build', '.next', 'coverage',
    '__pycache__', '.venv', 'venv', 'graphify-out', '.DS_Store',
    '.brain', '.cache', '.output', '.nuxt', '.svelte-kit',
  ];
  const ignoreSet = new Set([...defaultIgnore, ...(ignore || [])]);

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (ignoreSet.has(entry.name)) continue;
      if (entry.name.startsWith('.') && !isKnownDotFile(entry.name)) continue;

      const fullPath = path.join(dir, entry.name);
      const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        results.push(...scanFiles(fullPath, rootDir, ignore));
      } else {
        // Skip lock files and binary files
        const skipExts = ['.lock', '.lockb', '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.wav'];
        if (skipExts.includes(path.extname(entry.name).toLowerCase())) continue;

        try {
          const stat = fs.statSync(fullPath);
          results.push({
            relativePath,
            absolutePath: fullPath,
            size: stat.size,
            extension: path.extname(entry.name),
            modifiedTime: stat.mtime,
          });
        } catch (_) { /* permission error, skip */ }
      }
    }
  } catch (_) { /* permission error, skip */ }

  return results;
}

/**
 * Generate a purpose description for a file based on its name/path
 */
function guessFilePurpose(relativePath) {
  const name = path.basename(relativePath).toLowerCase();
  const dir = path.dirname(relativePath).toLowerCase();

  // Common file names
  const knownFiles = {
    'package.json': 'Node.js package configuration and dependencies',
    'tsconfig.json': 'TypeScript compiler configuration',
    'readme.md': 'Project documentation',
    '.env': 'Environment variables (local)',
    '.env.example': 'Environment variable template',
    '.gitignore': 'Git ignore patterns',
    'dockerfile': 'Docker container definition',
    'docker-compose.yml': 'Docker multi-container orchestration',
    'docker-compose.yaml': 'Docker multi-container orchestration',
    '.eslintrc.js': 'ESLint configuration',
    '.eslintrc.json': 'ESLint configuration',
    'eslint.config.js': 'ESLint flat config',
    '.prettierrc': 'Prettier formatting configuration',
    'jest.config.js': 'Jest test configuration',
    'vitest.config.ts': 'Vitest test configuration',
    'vite.config.ts': 'Vite build configuration',
    'vite.config.js': 'Vite build configuration',
    'next.config.js': 'Next.js configuration',
    'next.config.mjs': 'Next.js configuration',
    'tailwind.config.js': 'Tailwind CSS configuration',
    'tailwind.config.ts': 'Tailwind CSS configuration',
    'postcss.config.js': 'PostCSS configuration',
    'requirements.txt': 'Python dependencies',
    'pyproject.toml': 'Python project configuration',
    'go.mod': 'Go module definition',
    'cargo.toml': 'Rust package configuration',
    'agents.md': 'AI agent instructions and project context',
    'claude.md': 'Claude Code agent instructions',
    '.cursorrules': 'Cursor IDE agent rules',
    '.windsurfrules': 'Windsurf IDE agent rules',
  };

  if (knownFiles[name]) return knownFiles[name];

  // Guess by directory
  if (dir.includes('test') || dir.includes('__test__') || dir.includes('spec')) {
    return `Test file`;
  }
  if (dir.includes('component') || dir.includes('components')) {
    return `UI component`;
  }
  if (dir.includes('api') || dir.includes('routes')) {
    return `API endpoint/route`;
  }
  if (dir.includes('util') || dir.includes('utils') || dir.includes('helpers')) {
    return `Utility/helper functions`;
  }
  if (dir.includes('lib')) {
    return `Library module`;
  }
  if (dir.includes('config')) {
    return `Configuration`;
  }
  if (dir.includes('middleware')) {
    return `Middleware`;
  }
  if (dir.includes('model') || dir.includes('models')) {
    return `Data model`;
  }
  if (dir.includes('service') || dir.includes('services')) {
    return `Service layer`;
  }
  if (dir.includes('hook') || dir.includes('hooks')) {
    return `Custom hook`;
  }
  if (dir.includes('style') || dir.includes('styles') || dir.includes('css')) {
    return `Styles`;
  }
  if (dir.includes('type') || dir.includes('types')) {
    return `Type definitions`;
  }
  if (dir.includes('page') || dir.includes('pages') || dir.includes('views')) {
    return `Page/view`;
  }
  if (dir.includes('store') || dir.includes('state')) {
    return `State management`;
  }
  if (dir.includes('public') || dir.includes('static') || dir.includes('assets')) {
    return `Static asset`;
  }
  if (dir.includes('script') || dir.includes('scripts')) {
    return `Utility script`;
  }
  if (dir.includes('migration') || dir.includes('migrations')) {
    return `Database migration`;
  }
  if (dir.includes('seed') || dir.includes('seeds')) {
    return `Database seed data`;
  }
  if (dir.includes('doc') || dir.includes('docs')) {
    return `Documentation`;
  }

  // Guess by file extension
  const ext = path.extname(name);
  const extGuess = {
    '.js': 'JavaScript module',
    '.ts': 'TypeScript module',
    '.jsx': 'React component',
    '.tsx': 'React component (TypeScript)',
    '.py': 'Python module',
    '.go': 'Go source file',
    '.rs': 'Rust source file',
    '.css': 'Stylesheet',
    '.scss': 'SCSS stylesheet',
    '.html': 'HTML page',
    '.json': 'JSON configuration',
    '.yaml': 'YAML configuration',
    '.yml': 'YAML configuration',
    '.md': 'Documentation',
    '.sql': 'SQL script',
    '.sh': 'Shell script',
    '.ps1': 'PowerShell script',
    '.toml': 'TOML configuration',
  };

  return extGuess[ext] || 'Project file';
}

/**
 * Format today's date as YYYY-MM-DD
 */
function today() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Format tech stack as a readable string
 */
function formatTechStack(techStack) {
  const parts = [];
  if (techStack.languages.length) parts.push(techStack.languages.join(', '));
  if (techStack.frameworks.length) parts.push(techStack.frameworks.join(', '));
  if (techStack.tools.length) parts.push(techStack.tools.join(', '));
  return parts.join(' · ') || 'Not detected';
}

/**
 * Generate AGENTS.md content
 */
function generateAgentsMd(projectName, projectDescription, techStack, packageManager) {
  const pkgRoot = path.resolve(__dirname, '..', '..');
  const templatePath = path.join(pkgRoot, 'templates', 'AGENTS.md.template');
  let protocolVersion = 'unknown';

  try {
    protocolVersion = JSON.parse(
      fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8')
    ).version;
  } catch (_) { /* use unknown fallback */ }

  // If template exists, use it; otherwise use inline template
  try {
    let template = fs.readFileSync(templatePath, 'utf8');
    template = template.replace(/\{\{projectName\}\}/g, projectName);
    template = template.replace(/\{\{projectDescription\}\}/g, projectDescription);
    template = template.replace(/\{\{protocolVersion\}\}/g, protocolVersion);
    template = template.replace(/\{\{techStack\}\}/g, formatTechStack(techStack));
    template = template.replace(/\{\{packageManager\}\}/g, packageManager);
    // Remove conditional blocks (simple handling)
    template = template.replace(/\{\{#if \w+\}\}[\s\S]*?\{\{\/if\}\}/g, '');
    return template;
  } catch (_) {
    // Inline fallback
    return `# ${projectName}

> ${projectDescription}

---

<!-- project-brain-protocol:start version=${protocolVersion} -->
## 🧠 BRAIN PROTOCOL — MANDATORY

> **STOP. READ THIS BEFORE DOING ANYTHING.**
>
> This project uses the Project Brain Protocol for context management.
> You MUST follow these rules for EVERY task.

### Pre-flight (Before ANY work)
1. Read \`docs/context.md\` — understand current state and recent changes
2. Read \`docs/map.md\` — understand the codebase structure

### Post-flight (After ANY code or doc change)
1. Run \`brain check\` in the terminal
2. If it reports issues, update the brain files:
   - \`docs/map.md\` — add/remove/update file entries for any files you created, deleted, renamed, or significantly changed
   - \`docs/context.md\` — add a new entry to Recent Changes describing what you did and why
3. Do NOT consider your task complete until \`brain check\` returns healthy

### Checkpoint Rule
After completing a feature, bug fix, or refactor:
- Add a rolling window entry to \`docs/context.md\` with: date, summary, what changed, why, files affected
- If there are more than 10 entries in Recent Changes, compress the oldest into the History Summary section

### Map Rule
When creating, deleting, or renaming ANY file:
- Update \`docs/map.md\` immediately with the file's path, purpose, and today's date
- This applies to ALL files: code, docs, config, assets — everything

### Protocol Upgrade Rule
- After updating the \`brain\` CLI, run \`brain upgrade --check\`
- If an update is available, review it with \`brain upgrade\` and apply it with \`brain upgrade --apply\`
- Treat content between the \`project-brain-protocol:start\` and \`project-brain-protocol:end\` markers as managed; keep project-specific instructions outside those markers

### AGENTS.md Maintenance
Treat \`AGENTS.md\` as the durable source of project-wide instructions:
- Update it when stable facts become known or change: project purpose, tech stack, package manager, build/test/run commands, coding conventions, or architectural constraints
- For a project initialized while blank, replace generic placeholders as soon as the project direction or implementation makes the real values clear
- Keep temporary status and recent work in \`docs/context.md\`, not \`AGENTS.md\`
- Record meaningful \`AGENTS.md\` changes in \`docs/context.md\` and keep its \`docs/map.md\` entry current

<!-- project-brain-protocol:end -->
---

## Project Info

- **Tech Stack**: ${formatTechStack(techStack)}
- **Package Manager**: ${packageManager}

## Build & Run Commands

*Add your build, test, and run commands here.*

## Coding Conventions

*Add project-specific coding conventions here.*

## Architecture Notes

*Add architectural decisions and patterns here.*
`;
  }
}

/**
 * Generate docs/context.md content
 */
function generateContextMd(projectName, projectDescription, techStack) {
  const date = today();

  return `# Project Context

## Current State
${projectName} — ${projectDescription}

Project initialized with Project Brain Protocol.

## Recent Changes
<!-- Newest first. Max 10 entries. Oldest auto-compress to History Summary. -->

### ${date} — Project Initialized
- Set up Project Brain Protocol
- Created brain files: AGENTS.md, docs/context.md, docs/map.md
- Tech stack: ${formatTechStack(techStack)}

## History Summary
<!-- Compressed summaries of older changes go here -->

*No history yet — project just initialized.*

## Next Steps
<!-- What should be worked on next? -->

*Define initial project goals and begin implementation.*

## Known Issues
<!-- Active bugs, tech debt, or blockers -->

*None yet.*
`;
}

/**
 * Generate docs/map.md content
 */
function generateMapMd(files) {
  const date = today();
  let mapEntries = '';

  for (const file of files) {
    const purpose = guessFilePurpose(file.relativePath);
    mapEntries += `| \`${file.relativePath}\` | ${purpose} | ${date} |\n`;
  }

  // Always include brain files
  const brainFiles = [
    { path: 'AGENTS.md', purpose: 'AI agent instructions and brain protocol rules' },
    { path: 'docs/context.md', purpose: 'Living project context — rolling window of changes' },
    { path: 'docs/map.md', purpose: 'Codebase file manifest and architecture map' },
  ];

  let brainEntries = '';
  for (const bf of brainFiles) {
    // Only add if not already in file list
    if (!files.find(f => f.relativePath === bf.path)) {
      brainEntries += `| \`${bf.path}\` | ${bf.purpose} | ${date} |\n`;
    }
  }

  return `# Codebase Map

> Auto-maintained by agents. Run \`brain check\` to verify freshness.

## File Manifest

| File | Purpose | Last Updated |
|------|---------|--------------|
${brainEntries}${mapEntries}
## Architecture Overview

*Describe how the main components connect and interact.*

## Graphify

Status: Not activated. Run \`brain graphify\` when project complexity grows.
`;
}

/**
 * Main init command
 */
async function run(cwd, args) {
  console.log('\n🧠 Project Brain Protocol — Init\n');

  // Check if brain already exists
  const agentsMdPath = path.join(cwd, 'AGENTS.md');
  const contextPath = path.join(cwd, 'docs', 'context.md');
  const mapPath = path.join(cwd, 'docs', 'map.md');

  if (fs.existsSync(contextPath) && fs.existsSync(mapPath)) {
    console.log('⚠️  Brain protocol already initialized in this directory.');
    console.log('   Found: docs/context.md, docs/map.md');
    console.log('   Run `brain check` to verify health.\n');
    return 0;
  }

  // Scan existing files
  const existingFiles = scanFiles(cwd, cwd, []);
  const isExistingProject = hasProjectContent(cwd);

  if (isExistingProject) {
    console.log(`📂 Detected existing project content (${existingFiles.length} scannable files).`);
  } else {
    console.log('📂 Empty directory detected — starting fresh.');
  }

  // Check for non-interactive mode
  const nonInteractive = args.includes('--yes') || args.includes('-y');

  // Detect or ask for project info
  let projectName = detectProjectName(cwd);
  let projectDescription = '';
  let techStack = { languages: [], frameworks: [], tools: [], packageManager: 'none' };

  if (isExistingProject) {
    techStack = detectTechStackFromFiles(cwd, existingFiles);
    console.log(`\n🔍 Auto-detected:`);
    console.log(`   Name: ${projectName}`);
    console.log(`   Tech: ${formatTechStack(techStack)}`);
    console.log(`   Package Manager: ${techStack.packageManager}`);
  }

  // Ask project name (with detected default)
  if (!nonInteractive) {
    projectName = await askText('📝 Project name', projectName);
  } else {
    console.log(`\n📝 Project name: ${projectName}`);
  }

  // Ask what the project is about. A blank project has no evidence to infer this
  // from, so require a real answer instead of silently accepting a generic value.
  if (!nonInteractive) {
    if (isExistingProject) {
      projectDescription = await askText('📝 Briefly, what is this project about?', '');
    } else {
      projectDescription = await askRequiredText('📝 This folder has no project files. Briefly, what is this project about?');
    }
  }
  if (!projectDescription) {
    projectDescription = `${projectName} project`;
  }

  // If no tech detected, ask
  if (techStack.languages.length === 0 && !nonInteractive) {
    const techChoice = await askMCQ('🔧 Primary tech stack?', [
      'JavaScript / TypeScript (Node.js)',
      'Python',
      'Go',
      'Rust',
      'Java / Kotlin',
      'C# / .NET',
      'Other / Mixed',
    ], 0);

    const techMap = [
      { languages: ['JavaScript', 'TypeScript'], packageManager: 'npm' },
      { languages: ['Python'], packageManager: 'pip' },
      { languages: ['Go'], packageManager: 'go modules' },
      { languages: ['Rust'], packageManager: 'cargo' },
      { languages: ['Java'], packageManager: 'maven/gradle' },
      { languages: ['C#'], packageManager: 'nuget' },
      { languages: ['Other'], packageManager: 'none' },
    ];

    techStack.languages = techMap[techChoice].languages;
    techStack.packageManager = techMap[techChoice].packageManager;
  }

  // Create docs/ directory
  const docsDir = path.join(cwd, 'docs');
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  // Generate and write brain files
  console.log('\n📝 Creating brain files...\n');

  // AGENTS.md
  const agentsMdContent = generateAgentsMd(
    projectName,
    projectDescription,
    techStack,
    techStack.packageManager,
  );
  fs.writeFileSync(agentsMdPath, agentsMdContent, 'utf8');
  console.log('   ✅ AGENTS.md');

  // docs/context.md
  const contextContent = generateContextMd(projectName, projectDescription, techStack);
  fs.writeFileSync(contextPath, contextContent, 'utf8');
  console.log('   ✅ docs/context.md');

  // Add graphify-out to .gitignore if not already there
  const gitignorePath = path.join(cwd, '.gitignore');
  const gitignoreEntry = '\n# Project Brain Protocol\ngraphify-out/\n.brain/backups/\n';
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    const missingEntries = [];
    if (!gitignore.includes('graphify-out/')) missingEntries.push('graphify-out/');
    if (!gitignore.includes('.brain/backups/')) missingEntries.push('.brain/backups/');
    if (missingEntries.length > 0) {
      fs.appendFileSync(
        gitignorePath,
        `\n# Project Brain Protocol\n${missingEntries.join('\n')}\n`,
        'utf8'
      );
      console.log(`   ✅ Updated .gitignore (added ${missingEntries.join(', ')})`);
    }
  } else {
    fs.writeFileSync(gitignorePath, gitignoreEntry.trim() + '\n', 'utf8');
    console.log('   ✅ Created .gitignore');
  }

  // docs/map.md — generated LAST so it includes all files created above
  // Re-scan to pick up AGENTS.md, .gitignore, etc.
  const allFiles = scanFiles(cwd, cwd, []);
  const mapContent = generateMapMd(allFiles);
  fs.writeFileSync(mapPath, mapContent, 'utf8');
  console.log('   ✅ docs/map.md');

  // Ask about additional agent configs
  if (!nonInteractive) {
    console.log('\n📋 Default agent configs: Antigravity, Codex (via AGENTS.md)');

    const addMore = await askMCQ('Would you like to add configs for other AI coding agents?', [
      'No — Antigravity + Codex is enough for now',
      'Yes — let me choose which agents to add',
    ], 0);

    if (addMore === 1) {
      const agents = [
        { name: 'claude-code', label: 'Claude Code (CLAUDE.md)' },
        { name: 'cursor', label: 'Cursor IDE (.cursorrules)' },
        { name: 'windsurf', label: 'Windsurf IDE (.windsurfrules)' },
        { name: 'copilot', label: 'GitHub Copilot (.github/copilot-instructions.md)' },
        { name: 'aider', label: 'Aider CLI (CONVENTIONS.md)' },
        { name: 'hermes', label: 'Hermes Agent (AGENTS.md)' },
      ];

      for (const agent of agents) {
        const add = await askMCQ(`Add ${agent.label}?`, ['Skip', 'Add'], 0);
        if (add === 1) {
          try {
            const addAgentCmd = require('./add-agent');
            await addAgentCmd.run(cwd, [agent.name]);
          } catch (err) {
            console.log(`   ⚠️  Could not add ${agent.name}: ${err.message}`);
          }
        }
      }
    }
  } // end if (!nonInteractive)

  // Summary
  console.log('\n' + '═'.repeat(50));
  console.log('🧠 Brain Protocol initialized successfully!\n');
  console.log('Files created:');
  console.log('  📄 AGENTS.md          — Protocol rules + project info');
  console.log('  📄 docs/context.md    — Living project context');
  console.log('  📄 docs/map.md        — Codebase file manifest\n');
  console.log('Next steps:');
  console.log('  1. Run `brain check` to verify brain health');
  console.log('  2. Start coding — agents will follow the protocol');
  console.log('  3. Run `brain status` anytime to see brain state\n');

  return 0;
}

module.exports = { run };
