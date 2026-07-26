'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const packageRoot = path.resolve(__dirname, '..');
const cliPath = path.join(packageRoot, 'bin', 'brain.js');
const sampleProject = fs.mkdtempSync(
  path.join(os.tmpdir(), 'project-brain-protocol-test-')
);
const contentProject = fs.mkdtempSync(
  path.join(os.tmpdir(), 'project-brain-protocol-content-test-')
);
const legacyProject = fs.mkdtempSync(
  path.join(os.tmpdir(), 'project-brain-protocol-upgrade-test-')
);
const customProject = fs.mkdtempSync(
  path.join(os.tmpdir(), 'project-brain-protocol-custom-test-')
);

function runBrain(args, cwd = packageRoot) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function expectSuccess(result, command) {
  assert.strictEqual(
    result.status,
    0,
    `${command} failed:\n${result.stderr || result.stdout}`
  );
}

try {
  const version = runBrain(['version']);
  expectSuccess(version, 'brain version');
  assert.match(version.stdout, /^project-brain-protocol v1\.1\.0/m);

  const help = runBrain(['help']);
  expectSuccess(help, 'brain help');
  assert.match(help.stdout, /Usage: brain <command> \[options\]/);
  assert.match(help.stdout, /upgrade\s+Preview or apply project protocol upgrades/);

  const agents = runBrain(['add-agent', '--list']);
  expectSuccess(agents, 'brain add-agent --list');
  assert.match(agents.stdout, /claude-code/);
  assert.match(agents.stdout, /copilot/);

  const init = runBrain(['init', '--yes'], sampleProject);
  expectSuccess(init, 'brain init --yes');
  assert.match(init.stdout, /Empty directory detected/);

  for (const relativePath of ['AGENTS.md', 'docs/context.md', 'docs/map.md']) {
    assert.ok(
      fs.existsSync(path.join(sampleProject, relativePath)),
      `${relativePath} was not created`
    );
  }

  const generatedAgents = fs.readFileSync(
    path.join(sampleProject, 'AGENTS.md'),
    'utf8'
  );
  assert.match(generatedAgents, /AGENTS\.md Maintenance/);
  assert.match(generatedAgents, /durable source of project-wide instructions/);
  assert.match(
    generatedAgents,
    /project-brain-protocol:start version=1\.1\.0/
  );

  const currentUpgradeCheck = runBrain(['upgrade', '--check'], sampleProject);
  expectSuccess(currentUpgradeCheck, 'brain upgrade --check (current)');
  assert.match(currentUpgradeCheck.stdout, /Managed protocol instructions are current/);

  const skill = fs.readFileSync(
    path.join(packageRoot, 'skill', 'SKILL.md'),
    'utf8'
  );
  assert.match(skill, /What is this project about\?/);
  assert.match(skill, /If project files exist, inspect the README/);

  fs.writeFileSync(path.join(contentProject, 'reference.png'), '', 'utf8');
  const contentInit = runBrain(['init', '--yes'], contentProject);
  expectSuccess(contentInit, 'brain init --yes with existing content');
  assert.match(contentInit.stdout, /Detected existing project content/);

  const legacyInit = runBrain(['init', '--yes'], legacyProject);
  expectSuccess(legacyInit, 'brain init --yes for legacy upgrade fixture');
  const legacyCursorAdd = runBrain(['add-agent', 'cursor'], legacyProject);
  expectSuccess(legacyCursorAdd, 'brain add-agent cursor for upgrade fixture');

  const legacyAgentsPath = path.join(legacyProject, 'AGENTS.md');
  const legacyContextPath = path.join(legacyProject, 'docs', 'context.md');
  const legacyMapPath = path.join(legacyProject, 'docs', 'map.md');
  const legacyCursorPath = path.join(legacyProject, '.cursorrules');
  const legacyAgents = fs.readFileSync(legacyAgentsPath, 'utf8')
    .replace(/^<!-- project-brain-protocol:start version=.*? -->\r?\n/m, '')
    .replace(/^<!-- project-brain-protocol:end -->\r?\n/m, '')
    .concat('\n## Team Notes\n\nKeep this custom instruction exactly.\n');
  fs.writeFileSync(legacyAgentsPath, legacyAgents, 'utf8');

  const legacyCursor = fs.readFileSync(legacyCursorPath, 'utf8')
    .replace(/^<!-- project-brain-protocol:agent-config.*? -->\r?\n/m, '')
    .replace(/\n### Protocol Upgrade Rule[\s\S]*$/, '\n')
    .concat('\nStale generated agent-config content.\n');
  fs.writeFileSync(legacyCursorPath, legacyCursor, 'utf8');
  const legacyMap = fs.readFileSync(legacyMapPath, 'utf8')
    .replace(
      '\n## Architecture Overview',
      `\n| \`.cursorrules\` | Cursor IDE agent rules | ${new Date().toISOString().split('T')[0]} |\n\n## Architecture Overview`
    );
  fs.writeFileSync(legacyMapPath, legacyMap, 'utf8');

  const extraEntries = Array.from({ length: 9 }, (_, index) =>
    `### 2026-07-${String(25 - index).padStart(2, '0')} — Fixture change ${index + 1}\n- Test entry`
  ).join('\n\n');
  const legacyContext = fs.readFileSync(legacyContextPath, 'utf8')
    .replace(
      '<!-- Newest first. Max 10 entries. Oldest auto-compress to History Summary. -->',
      `<!-- Newest first. Max 10 entries. Oldest auto-compress to History Summary. -->\n\n${extraEntries}`
    );
  fs.writeFileSync(legacyContextPath, legacyContext, 'utf8');

  const legacyHealth = runBrain(['check'], legacyProject);
  expectSuccess(legacyHealth, 'brain check for legacy project');
  assert.match(legacyHealth.stdout, /legacy\/unversioned; v1\.1\.0 available/);

  const legacyPreview = runBrain(['upgrade'], legacyProject);
  expectSuccess(legacyPreview, 'brain upgrade preview');
  assert.match(legacyPreview.stdout, /Proposed managed block/);
  assert.strictEqual(
    fs.readFileSync(legacyAgentsPath, 'utf8'),
    legacyAgents,
    'preview changed AGENTS.md'
  );

  const legacyUpgradeCheck = runBrain(['upgrade', '--check'], legacyProject);
  assert.strictEqual(legacyUpgradeCheck.status, 1);
  assert.match(legacyUpgradeCheck.stdout, /Upgrade available/);

  const legacyApply = runBrain(['upgrade', '--apply'], legacyProject);
  expectSuccess(legacyApply, 'brain upgrade --apply');
  assert.match(legacyApply.stdout, /AGENTS\.md upgraded to v1\.1\.0/);
  assert.match(legacyApply.stdout, /BRAIN IS HEALTHY/);

  const upgradedAgents = fs.readFileSync(legacyAgentsPath, 'utf8');
  assert.match(upgradedAgents, /project-brain-protocol:start version=1\.1\.0/);
  assert.match(upgradedAgents, /Keep this custom instruction exactly/);
  const upgradedCursor = fs.readFileSync(legacyCursorPath, 'utf8');
  assert.match(
    upgradedCursor,
    /project-brain-protocol:agent-config version=1\.1\.0/
  );
  assert.doesNotMatch(upgradedCursor, /Stale generated agent-config content/);
  assert.strictEqual(
    fs.readFileSync(
      path.join(
        legacyProject,
        '.brain',
        'backups',
        'AGENTS.md.before-v1.1.0.bak'
      ),
      'utf8'
    ),
    legacyAgents
  );
  assert.strictEqual(
    fs.readFileSync(
      path.join(
        legacyProject,
        '.brain',
        'backups',
        '.cursorrules.before-v1.1.0.bak'
      ),
      'utf8'
    ),
    legacyCursor
  );

  const upgradedContext = fs.readFileSync(legacyContextPath, 'utf8');
  assert.match(upgradedContext, /Brain Protocol upgraded to v1\.1\.0/);
  assert.strictEqual(
    (upgradedContext.match(/^###\s+/gm) || []).length,
    10,
    'upgrade did not maintain the 10-entry rolling window'
  );
  assert.match(upgradedContext, /History Summary[\s\S]*Project Initialized/);
  assert.match(
    fs.readFileSync(path.join(legacyProject, '.gitignore'), 'utf8'),
    /^\.brain\/backups\/$/m
  );

  const customInit = runBrain(['init', '--yes'], customProject);
  expectSuccess(customInit, 'brain init --yes for unrecognized fixture');
  const customAgentsPath = path.join(customProject, 'AGENTS.md');
  const customAgents = '# Custom Project\n\nKeep this file untouched.\n';
  fs.writeFileSync(customAgentsPath, customAgents, 'utf8');
  const unsafeUpgrade = runBrain(['upgrade', '--apply'], customProject);
  assert.strictEqual(unsafeUpgrade.status, 1);
  assert.match(unsafeUpgrade.stdout, /No files were changed/);
  assert.strictEqual(fs.readFileSync(customAgentsPath, 'utf8'), customAgents);
  assert.ok(
    !fs.existsSync(path.join(customProject, '.brain')),
    'unsafe upgrade created a backup or changed project state'
  );

  const check = runBrain(['check'], sampleProject);
  expectSuccess(check, 'brain check');
  assert.match(check.stdout, /project description is still generic/);
  assert.match(check.stdout, /BRAIN IS HEALTHY/);

  const status = runBrain(['status'], sampleProject);
  expectSuccess(status, 'brain status');
  assert.match(status.stdout, /Brain Status Dashboard/);

  console.log('Project Brain Protocol smoke tests passed.');
} finally {
  fs.rmSync(sampleProject, { recursive: true, force: true });
  fs.rmSync(contentProject, { recursive: true, force: true });
  fs.rmSync(legacyProject, { recursive: true, force: true });
  fs.rmSync(customProject, { recursive: true, force: true });
}
