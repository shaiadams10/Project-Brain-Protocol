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
  assert.match(version.stdout, /^project-brain-protocol v1\.0\.0/m);

  const help = runBrain(['help']);
  expectSuccess(help, 'brain help');
  assert.match(help.stdout, /Usage: brain <command> \[options\]/);

  const agents = runBrain(['add-agent', '--list']);
  expectSuccess(agents, 'brain add-agent --list');
  assert.match(agents.stdout, /claude-code/);
  assert.match(agents.stdout, /copilot/);

  const init = runBrain(['init', '--yes'], sampleProject);
  expectSuccess(init, 'brain init --yes');

  for (const relativePath of ['AGENTS.md', 'docs/context.md', 'docs/map.md']) {
    assert.ok(
      fs.existsSync(path.join(sampleProject, relativePath)),
      `${relativePath} was not created`
    );
  }

  const check = runBrain(['check'], sampleProject);
  expectSuccess(check, 'brain check');
  assert.match(check.stdout, /BRAIN IS HEALTHY/);

  const status = runBrain(['status'], sampleProject);
  expectSuccess(status, 'brain status');
  assert.match(status.stdout, /Brain Status Dashboard/);

  console.log('Project Brain Protocol smoke tests passed.');
} finally {
  fs.rmSync(sampleProject, { recursive: true, force: true });
}
