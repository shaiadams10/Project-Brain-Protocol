/**
 * Parses docs/map.md manifest table.
 * @param {string} content - Markdown file content.
 * @returns {Array<Object>} Array of file objects.
 */
function parseMapFile(content) {
  if (!content) return [];
  const lines = content.split('\n');
  const entries = [];
  
  // Find the table header
  let inTable = false;
  for (const line of lines) {
    if (line.trim().startsWith('| File | Purpose | Last Updated |') || line.trim().startsWith('|File|Purpose|Last Updated|')) {
      inTable = true;
      continue;
    }
    if (inTable && line.trim().startsWith('|---')) {
      continue;
    }
    if (inTable && line.trim().startsWith('|')) {
      const parts = line.split('|').map(p => p.trim());
      if (parts.length >= 4) { // leading |, 3 cols, trailing | -> 5 parts
        const filePath = parts[1];
        const purpose = parts[2];
        const lastUpdated = parts[3];
        if (filePath && filePath !== 'File') {
          entries.push({ filePath, purpose, lastUpdated });
        }
      }
    } else if (inTable && line.trim() === '') {
      inTable = false;
    }
  }
  return entries;
}

/**
 * Parses docs/context.md.
 * @param {string} content - Markdown file content.
 * @returns {Object} Context data structure.
 */
function parseContextFile(content) {
  const result = {
    currentState: '',
    recentChanges: [],
    historySummary: '',
    nextSteps: '',
    knownIssues: ''
  };
  
  if (!content) return result;
  
  // Simple regex-based section extraction
  const extractSection = (heading) => {
    const regex = new RegExp(`##\\s+${heading}\\s*\\n([\\s\\S]*?)(?=\\n##\\s|$)`, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : '';
  };

  result.currentState = extractSection('Current State');
  result.historySummary = extractSection('History Summary');
  result.nextSteps = extractSection('Next Steps');
  result.knownIssues = extractSection('Known Issues');

  // Parse recent changes table if it exists
  const recentChangesStr = extractSection('Recent Changes');
  if (recentChangesStr) {
    const lines = recentChangesStr.split('\n');
    let inTable = false;
    for (const line of lines) {
      if (line.trim().includes('| Date | Summary | Details | Files |')) {
        inTable = true;
        continue;
      }
      if (inTable && line.trim().startsWith('|---')) continue;
      
      if (inTable && line.trim().startsWith('|')) {
        const parts = line.split('|').map(p => p.trim());
        if (parts.length >= 5) {
          result.recentChanges.push({
            date: parts[1],
            summary: parts[2],
            details: parts[3],
            files: parts[4]
          });
        }
      }
    }
  }

  return result;
}

/**
 * Counts the number of entries in the recent changes window.
 * @param {string} content - Context file content.
 * @returns {number} Number of entries.
 */
function countContextEntries(content) {
  const parsed = parseContextFile(content);
  return parsed.recentChanges.length;
}

/**
 * Generates a map.md table row.
 * @param {string} filePath - Path to the file.
 * @param {string} purpose - Purpose of the file.
 * @returns {string} Markdown table row.
 */
function generateMapEntry(filePath, purpose) {
  const date = new Date().toISOString().split('T')[0];
  return `| ${filePath} | ${purpose} | ${date} |`;
}

/**
 * Generates complete map.md content.
 * @param {Array<Object>} entries - Array of file entries.
 * @param {string} architectureOverview - Overview text.
 * @param {string} graphifyStatus - Graphify integration status.
 * @returns {string} Markdown content.
 */
function serializeMapFile(entries, architectureOverview, graphifyStatus) {
  let output = '# Architecture Map\n\n';
  output += '## Overview\n' + (architectureOverview || 'Architecture overview goes here.') + '\n\n';
  
  if (graphifyStatus) {
    output += '## Graphify Status\n' + graphifyStatus + '\n\n';
  }

  output += '## File Manifest\n\n';
  output += '| File | Purpose | Last Updated |\n';
  output += '|---|---|---|\n';
  
  for (const entry of entries) {
    const date = entry.lastUpdated || new Date().toISOString().split('T')[0];
    output += `| ${entry.filePath} | ${entry.purpose} | ${date} |\n`;
  }
  
  return output;
}

/**
 * Generates complete context.md content.
 * @param {Object} data - Context data.
 * @returns {string} Markdown content.
 */
function serializeContextFile(data) {
  let output = '# Context\n\n';
  
  output += '## Current State\n';
  output += (data.currentState || 'Initial state') + '\n\n';
  
  output += '## Recent Changes\n';
  output += '| Date | Summary | Details | Files |\n';
  output += '|---|---|---|---|\n';
  
  if (data.recentChanges && data.recentChanges.length > 0) {
    for (const change of data.recentChanges) {
      output += `| ${change.date} | ${change.summary} | ${change.details} | ${change.files} |\n`;
    }
  } else {
    output += `| ${new Date().toISOString().split('T')[0]} | Initialized | Created context | N/A |\n`;
  }
  output += '\n';

  output += '## History Summary\n';
  output += (data.historySummary || 'No history yet.') + '\n\n';
  
  output += '## Next Steps\n';
  output += (data.nextSteps || '- Define next steps') + '\n\n';
  
  output += '## Known Issues\n';
  output += (data.knownIssues || '- None recorded');
  
  return output;
}

module.exports = {
  parseMapFile,
  parseContextFile,
  countContextEntries,
  generateMapEntry,
  serializeMapFile,
  serializeContextFile
};
