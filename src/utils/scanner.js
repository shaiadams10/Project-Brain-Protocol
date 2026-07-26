const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_IGNORE = [
  'node_modules', '.git', 'dist', 'build', '.next', 'coverage',
  '__pycache__', '.venv', 'venv', 'graphify-out', '.DS_Store',
  '.brain',
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'
];

/**
 * Checks if a relative path matches any ignore patterns.
 * Basic implementation of glob matching for standard cases.
 */
function isIgnored(relativePath, ignorePatterns) {
  const parts = relativePath.split(path.sep);
  return ignorePatterns.some(pattern => {
    // Simple matching: exact match or directory match
    if (parts.includes(pattern)) return true;
    
    // Glob matching (simplified)
    if (pattern.includes('*')) {
      const regexStr = pattern
        .replace(/\./g, '\\.')
        .replace(/\*\*/g, '.*')
        .replace(/\*/g, '[^/\\\\]*');
      const regex = new RegExp(`^${regexStr}$`);
      return parts.some(part => regex.test(part));
    }
    return false;
  });
}

/**
 * Recursively scans a directory.
 * @param {string} rootDir - The directory to scan.
 * @param {Object} options - Options object.
 * @param {string[]} [options.ignore] - Array of patterns to ignore.
 * @returns {Array<Object>} Array of file objects.
 */
function scanDirectory(rootDir, options = {}) {
  const ignorePatterns = options.ignore || DEFAULT_IGNORE;
  const results = [];

  function scan(currentDir) {
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch (err) {
      // Gracefully handle permission denied or other read errors
      return;
    }

    for (const entry of entries) {
      const absolutePath = path.join(currentDir, entry.name);
      const relativePath = path.relative(rootDir, absolutePath);

      if (isIgnored(relativePath, ignorePatterns)) {
        continue;
      }

      try {
        const stats = fs.statSync(absolutePath);
        results.push({
          relativePath,
          absolutePath,
          isDirectory: stats.isDirectory(),
          size: stats.size,
          extension: entry.isDirectory() ? '' : path.extname(entry.name),
          modifiedTime: stats.mtime
        });

        if (entry.isDirectory()) {
          scan(absolutePath);
        }
      } catch (err) {
        // Handle stat errors gracefully
        continue;
      }
    }
  }

  scan(rootDir);
  return results;
}

/**
 * Computes the MD5 hash of a file's content.
 * @param {string} filePath - Path to the file.
 * @returns {string} MD5 hash.
 */
function getFileHash(filePath) {
  try {
    const content = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(content).digest('hex');
  } catch (err) {
    return '';
  }
}

/**
 * Reads .gitignore and merges it with default patterns.
 * @param {string} rootDir - The root directory to check for .gitignore.
 * @returns {string[]} Combined ignore patterns.
 */
function getIgnorePatterns(rootDir) {
  const gitignorePath = path.join(rootDir, '.gitignore');
  let patterns = [...DEFAULT_IGNORE];
  try {
    if (fs.existsSync(gitignorePath)) {
      const content = fs.readFileSync(gitignorePath, 'utf-8');
      const gitPatterns = content.split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('#'));
      patterns = [...new Set([...patterns, ...gitPatterns])];
    }
  } catch (err) {
    // Ignore errors reading gitignore
  }
  return patterns;
}

module.exports = {
  scanDirectory,
  getFileHash,
  getIgnorePatterns
};
