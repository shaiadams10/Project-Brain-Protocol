const fs = require('fs');
const path = require('path');

const AGENT_CONFIG_MAP = {
  'antigravity': { targetFile: 'AGENTS.md', description: 'Google Antigravity / Gemini CLI' },
  'codex': { targetFile: 'AGENTS.md', description: 'OpenAI Codex CLI' },
  'claude-code': { targetFile: 'CLAUDE.md', description: 'Anthropic Claude Code' },
  'cursor': { targetFile: '.cursorrules', description: 'Cursor IDE' },
  'windsurf': { targetFile: '.windsurfrules', description: 'Windsurf IDE' },
  'copilot': { targetFile: '.github/copilot-instructions.md', description: 'GitHub Copilot' },
  'aider': { targetFile: 'CONVENTIONS.md', description: 'Aider CLI' },
  'hermes': { targetFile: 'AGENTS.md', description: 'Hermes Agent' }
};

/**
 * Returns the package root directory.
 * @returns {string} Absolute path to the package root.
 */
function getPackageRoot() {
  // Assuming this file is in src/utils/templates.js
  // Root should be two levels up: src -> root
  return path.resolve(__dirname, '..', '..');
}

/**
 * Renders a simple mustache-style template.
 * @param {string} templateContent - Template string.
 * @param {Object} variables - Values to replace.
 * @returns {string} Rendered string.
 */
function renderTemplate(templateContent, variables) {
  let output = templateContent;

  // Process {{#each items}}...{{/each}}
  const eachRegex = /\{\{#each\s+([a-zA-Z0-9_]+)\}\}([\s\S]*?)\{\{\/each\}\}/g;
  output = output.replace(eachRegex, (match, varName, content) => {
    const list = variables[varName];
    if (Array.isArray(list)) {
      return list.map(item => {
        // Simple property replacement in loop context
        let itemContent = content;
        for (const [key, val] of Object.entries(item)) {
          const itemVarRegex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
          itemContent = itemContent.replace(itemVarRegex, val);
        }
        return itemContent;
      }).join('');
    }
    return '';
  });

  // Process {{#if varName}}...{{/if}}
  const ifRegex = /\{\{#if\s+([a-zA-Z0-9_]+)\}\}([\s\S]*?)\{\{\/if\}\}/g;
  output = output.replace(ifRegex, (match, varName, content) => {
    if (variables[varName]) {
      return content;
    }
    return '';
  });

  // Process simple variables {{varName}}
  const varRegex = /\{\{([a-zA-Z0-9_]+)\}\}/g;
  output = output.replace(varRegex, (match, varName) => {
    return variables[varName] !== undefined ? variables[varName] : match;
  });

  return output;
}

/**
 * Loads a template file.
 * @param {string} templateName - Name of the template relative to templates/
 * @returns {string} Template content.
 */
function loadTemplate(templateName) {
  const root = getPackageRoot();
  const templatePath = path.join(root, 'templates', templateName);
  return fs.readFileSync(templatePath, 'utf8');
}

/**
 * Loads and renders a template.
 * @param {string} templateName - Template file name.
 * @param {Object} variables - Variables to render.
 * @returns {string} Rendered content.
 */
function renderBrainFile(templateName, variables) {
  const content = loadTemplate(templateName);
  return renderTemplate(content, variables);
}

/**
 * Gets list of available agents in templates/agents/.
 * @returns {string[]} List of agent names without extensions.
 */
function getAvailableAgents() {
  const root = getPackageRoot();
  const agentsDir = path.join(root, 'templates', 'agents');
  try {
    const files = fs.readdirSync(agentsDir);
    return files
      .filter(f => !f.isDirectory && (f.endsWith('.md') || f.endsWith('.txt')))
      .map(f => path.basename(f, path.extname(f)));
  } catch(e) {
    // If directory doesn't exist or other error, fallback to keys of AGENT_CONFIG_MAP
    return Object.keys(AGENT_CONFIG_MAP);
  }
}

/**
 * Gets configuration metadata for a specific agent.
 * @param {string} agentName - Name of the agent.
 * @returns {Object|null} Agent config object or null.
 */
function getAgentConfig(agentName) {
  return AGENT_CONFIG_MAP[agentName] || null;
}

module.exports = {
  renderTemplate,
  loadTemplate,
  renderBrainFile,
  getPackageRoot,
  getAvailableAgents,
  getAgentConfig
};
