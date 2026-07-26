const fs = require('fs');
const path = require('path');

/**
 * Detects the tech stack based on files.
 * @param {Array<Object>} files - Files from scanDirectory.
 * @returns {Object} Detected tech stack info.
 */
function detectTechStack(files) {
  const result = {
    languages: new Set(),
    frameworks: new Set(),
    tools: new Set(),
    packageManager: 'npm'
  };

  const fileNames = files.map(f => path.basename(f.relativePath));
  const extensions = files.map(f => f.extension.toLowerCase());

  // Check Languages
  if (extensions.includes('.js') || extensions.includes('.jsx')) result.languages.add('JavaScript');
  if (extensions.includes('.ts') || extensions.includes('.tsx')) result.languages.add('TypeScript');
  if (extensions.includes('.py')) result.languages.add('Python');
  if (extensions.includes('.go')) result.languages.add('Go');
  if (extensions.includes('.rs')) result.languages.add('Rust');
  if (extensions.includes('.java')) result.languages.add('Java');
  if (extensions.includes('.cs')) result.languages.add('C#');

  // Check configuration files
  if (fileNames.includes('package.json')) {
    result.languages.add('JavaScript');
    try {
      const pkgFile = files.find(f => path.basename(f.relativePath) === 'package.json');
      if (pkgFile) {
        const pkgContent = fs.readFileSync(pkgFile.absolutePath, 'utf8');
        const pkg = JSON.parse(pkgContent);
        const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
        
        if (deps['react']) result.frameworks.add('React');
        if (deps['next']) result.frameworks.add('Next.js');
        if (deps['vue']) result.frameworks.add('Vue');
        if (deps['express']) result.frameworks.add('Express');
        if (deps['jest']) result.tools.add('Jest');
        if (deps['eslint']) result.tools.add('ESLint');
      }
    } catch(e) {}
  }
  
  if (fileNames.includes('yarn.lock')) result.packageManager = 'yarn';
  else if (fileNames.includes('pnpm-lock.yaml')) result.packageManager = 'pnpm';

  if (fileNames.includes('requirements.txt') || fileNames.includes('pyproject.toml') || fileNames.includes('Pipfile')) {
    result.languages.add('Python');
    if (fileNames.includes('Pipfile')) result.packageManager = 'pipenv';
    else if (fileNames.includes('pyproject.toml')) result.packageManager = 'poetry'; // or flit etc
    else result.packageManager = 'pip';
  }

  if (fileNames.includes('go.mod')) {
    result.languages.add('Go');
    result.packageManager = 'go modules';
  }

  if (fileNames.includes('Cargo.toml')) {
    result.languages.add('Rust');
    result.packageManager = 'cargo';
  }

  if (fileNames.includes('pom.xml')) {
    result.languages.add('Java');
    result.packageManager = 'maven';
  } else if (fileNames.includes('build.gradle')) {
    result.languages.add('Java');
    result.packageManager = 'gradle';
  }

  if (fileNames.includes('docker-compose.yml') || fileNames.includes('Dockerfile')) {
    result.tools.add('Docker');
  }

  return {
    languages: Array.from(result.languages),
    frameworks: Array.from(result.frameworks),
    tools: Array.from(result.tools),
    packageManager: result.packageManager
  };
}

/**
 * Computes passive complexity score.
 * @param {string} rootDir - The root directory path.
 * @param {Array<Object>} files - Array of file objects.
 * @returns {Object} Complexity scores and metrics.
 */
function computeComplexityScore(rootDir, files) {
  let importCount = 0;
  const uniqueExtensions = new Set();
  let maxDepth = 0;
  let configCount = 0;

  const configFiles = ['package.json', 'docker-compose.yml', 'docker-compose.yaml', '.env', 'tsconfig.json', 'jest.config.js', 'webpack.config.js'];
  const codeExtensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.c', '.h', '.hpp'];

  for (const file of files) {
    if (file.isDirectory) continue;
    
    // Depth
    const depth = file.relativePath.split(path.sep).length - 1;
    if (depth > maxDepth) maxDepth = depth;

    // Configs
    const filename = path.basename(file.relativePath);
    if (configFiles.includes(filename) || filename.startsWith('.eslintrc')) {
      configCount++;
    }

    // Extensions
    if (file.extension) {
      uniqueExtensions.add(file.extension.toLowerCase());
    }

    // Imports (fast read)
    if (codeExtensions.includes(file.extension.toLowerCase())) {
      try {
        const content = fs.readFileSync(file.absolutePath, 'utf8');
        const lines = content.split(/\r?\n/).slice(0, 50); // Read only first 50 lines
        
        for (const line of lines) {
          const tLine = line.trim();
          if (tLine.startsWith('import ') || 
              tLine.includes(' require(') || 
              tLine.startsWith('const ') && tLine.includes('require(') ||
              tLine.startsWith('from ') && tLine.includes(' import ') ||
              tLine.startsWith('using ') && tLine.endsWith(';')) {
            importCount++;
          }
        }
      } catch(e) {
        // ignore read errors
      }
    }
  }

  const numExtensions = uniqueExtensions.size;
  
  // Weights: imports * 0.4 + extensions * 0.2 + depth * 0.2 + configs * 0.2
  const score = (importCount * 0.4) + (numExtensions * 0.2) + (maxDepth * 0.2) + (configCount * 0.2);
  const THRESHOLD = 15;

  return {
    score,
    imports: importCount,
    extensions: numExtensions,
    depth: maxDepth,
    configs: configCount,
    shouldSuggestGraphify: score > THRESHOLD
  };
}

/**
 * Tries to detect the project name.
 * @param {string} rootDir - Root directory.
 * @param {Array<Object>} files - Array of file objects.
 * @returns {string} Detected project name.
 */
function detectProjectName(rootDir, files) {
  // Try package.json
  const pkgFile = files.find(f => path.basename(f.relativePath) === 'package.json');
  if (pkgFile) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgFile.absolutePath, 'utf8'));
      if (pkg.name) return pkg.name;
    } catch(e) {}
  }
  
  // Try pyproject.toml
  const pyprojFile = files.find(f => path.basename(f.relativePath) === 'pyproject.toml');
  if (pyprojFile) {
    try {
      const content = fs.readFileSync(pyprojFile.absolutePath, 'utf8');
      const match = content.match(/name\s*=\s*["']([^"']+)["']/);
      if (match) return match[1];
    } catch(e) {}
  }

  // Fallback to directory name
  return path.basename(rootDir);
}

module.exports = {
  detectTechStack,
  computeComplexityScore,
  detectProjectName
};
