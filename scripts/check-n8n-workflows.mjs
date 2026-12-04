#!/usr/bin/env node
// CI guard for exported n8n workflows (n8n/workflows/*.json).
//
// Fails if a workflow could leak secrets or personal data, or if it lost a
// reliability guarantee we depend on. Run: pnpm check:n8n
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(import.meta.dirname, '..', 'n8n', 'workflows');
const ERROR_WORKFLOW_ID = 'lendloopErrorWf1';
const problems = [];

/** Keys that real n8n exports add and that can carry data we must not commit. */
const FORBIDDEN_KEYS = [
  'staticData',
  'shared',
  'createdAt',
  'updatedAt',
  'versionMetadata',
];

const SECRET_PATTERNS = [
  [/\b[0-9a-f]{40,}\b/i, 'long hex string (looks like a key or HMAC secret)'],
  [/\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/, 'API key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\./, 'JWT'],
  [
    /[A-Za-z0-9._%+-]+@(?!lendloop\.test\b)[A-Za-z0-9.-]+\.[a-z]{2,}/i,
    'email address',
  ],
];

function walk(value, path, visit) {
  visit(value, path);
  if (Array.isArray(value))
    value.forEach((item, index) => walk(item, `${path}[${index}]`, visit));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value))
      walk(child, `${path}.${key}`, visit);
  }
}

const files = readdirSync(DIR)
  .filter((file) => file.endsWith('.json'))
  .sort();
if (files.length < 3)
  problems.push(`expected 3 workflows in ${DIR}, found ${files.length}`);

for (const file of files) {
  const fail = (message) => problems.push(`${file}: ${message}`);
  const workflow = JSON.parse(readFileSync(join(DIR, file), 'utf8'));

  for (const key of FORBIDDEN_KEYS) {
    if (key in workflow)
      fail(`top-level "${key}" must be stripped (run pnpm n8n:export)`);
  }
  if (workflow.pinData && Object.keys(workflow.pinData).length > 0) {
    fail('pinData contains captured execution data');
  }
  if (workflow.meta?.instanceId) fail('meta.instanceId must be stripped');

  walk(workflow, '$', (value, path) => {
    if (typeof value !== 'string') return;
    for (const [pattern, label] of SECRET_PATTERNS) {
      if (pattern.test(value)) fail(`${label} at ${path}`);
    }
  });

  for (const node of workflow.nodes ?? []) {
    const where = `node "${node.name}"`;
    for (const [type, ref] of Object.entries(node.credentials ?? {})) {
      const keys = Object.keys(ref).sort().join(',');
      if (keys !== 'id,name')
        fail(
          `${where}: credential "${type}" must be a {id,name} reference only`,
        );
    }
    if (node.type === 'n8n-nodes-base.httpRequest' && !node.retryOnFail) {
      fail(`${where}: HTTP requests must retry on failure`);
    }
    if (node.type === 'n8n-nodes-base.emailSend' && !node.retryOnFail) {
      fail(`${where}: email sends must retry on failure`);
    }
    if (node.type === 'n8n-nodes-base.webhook') {
      if (node.parameters?.options?.rawBody !== true)
        fail(`${where}: rawBody is required for signature verification`);
      if (
        node.parameters?.authentication &&
        node.parameters.authentication !== 'none'
      ) {
        fail(`${where}: authentication is done by HMAC in code, not node auth`);
      }
    }
    const code = node.parameters?.jsCode ?? '';
    if (/SECRET/.test(code) && !/\$env\.[A-Z0-9_]*SECRET/.test(code)) {
      fail(`${where}: secrets must be read from $env`);
    }
  }

  const isErrorHandler = workflow.id === ERROR_WORKFLOW_ID;
  if (
    !isErrorHandler &&
    workflow.settings?.errorWorkflow !== ERROR_WORKFLOW_ID
  ) {
    fail(
      `settings.errorWorkflow must be "${ERROR_WORKFLOW_ID}" so failures are never silent`,
    );
  }
  if (
    !isErrorHandler &&
    workflow.settings?.saveDataSuccessExecution !== 'none'
  ) {
    fail(
      'settings.saveDataSuccessExecution must be "none" (executions contain recipient emails)',
    );
  }
}

// Both emails share one layout, pasted into each Code node: keep them equal.
const LAYOUT =
  /\/\/ --- LendLoop email layout[\s\S]*?\/\/ --- end LendLoop email layout ---/;
const layouts = files.flatMap((file) =>
  JSON.parse(readFileSync(join(DIR, file), 'utf8'))
    .nodes.map((node) => node.parameters?.jsCode?.match(LAYOUT)?.[0])
    .filter(Boolean)
    .map((layout) => ({ file, layout })),
);
if (layouts.length !== 2)
  problems.push(
    `expected the email layout in 2 nodes, found ${layouts.length}`,
  );
else if (layouts[0].layout !== layouts[1].layout)
  problems.push(
    `email layout differs between ${layouts[0].file} and ${layouts[1].file}`,
  );

if (problems.length > 0) {
  console.error(`n8n workflow check failed:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`n8n workflow check passed (${files.length} workflows).`);
