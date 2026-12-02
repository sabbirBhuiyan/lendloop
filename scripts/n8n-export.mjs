#!/usr/bin/env node
// Export workflows edited in the n8n UI back into n8n/workflows/*.json,
// stripping everything that is instance-specific or could carry data:
// sharing/owner info, static data (e.g. de-duplication history), pinned
// test data, timestamps and version metadata. Then runs the CI guard.
//
//   pnpm n8n:export
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const FILES = {
  lendloopErrorWf1: '00-error-handler.json',
  lendloopNotifyWf: '01-loan-event-notification.json',
  lendloopRemindWf: '02-overdue-reminders.json',
};
const KEEP = [
  'id',
  'name',
  'active',
  'nodes',
  'connections',
  'settings',
  'tags',
];

const temp = mkdtempSync(join(tmpdir(), 'lendloop-n8n-'));
try {
  execFileSync(
    'docker',
    [
      'compose',
      '--env-file',
      'n8n/.env',
      'run',
      '--rm',
      '--no-deps',
      '-v',
      `${temp}:/export`,
      '--entrypoint',
      'n8n',
      'n8n',
      'export:workflow',
      '--backup',
      '--output=/export/',
    ],
    { cwd: ROOT, stdio: 'inherit' },
  );

  for (const file of readdirSync(temp)) {
    const workflow = JSON.parse(readFileSync(join(temp, file), 'utf8'));
    const target = FILES[workflow.id];
    if (!target) {
      console.warn(
        `skipping unknown workflow ${workflow.id} (${workflow.name})`,
      );
      continue;
    }
    const clean = Object.fromEntries(KEEP.map((key) => [key, workflow[key]]));
    clean.active = true;
    clean.pinData = {};
    clean.tags = (workflow.tags ?? []).map(({ name }) => ({ name }));
    writeFileSync(
      join(ROOT, 'n8n', 'workflows', target),
      `${JSON.stringify(clean, null, 2)}\n`,
    );
    console.log(`exported ${target}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

execFileSync('node', [join(ROOT, 'scripts', 'check-n8n-workflows.mjs')], {
  stdio: 'inherit',
});
