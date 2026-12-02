// Renders n8n credentials from environment variables at container start.
// Output is a temporary file consumed by `n8n import:credentials`; nothing
// secret is ever committed. Exported workflows reference credentials by id
// and name only.
import { writeFileSync } from 'node:fs';

const out = process.argv[2];
if (!out) throw new Error('usage: render-credentials.mjs <output.json>');

const env = (name, fallback = '') => process.env[name] ?? fallback;

const credentials = [
  {
    id: 'lendloopSmtpCred',
    name: 'LendLoop SMTP',
    type: 'smtp',
    data: {
      host: env('LENDLOOP_SMTP_HOST', 'mailpit'),
      port: Number(env('LENDLOOP_SMTP_PORT', '1025')),
      secure: env('LENDLOOP_SMTP_SECURE', 'false') === 'true',
      user: env('LENDLOOP_SMTP_USER'),
      password: env('LENDLOOP_SMTP_PASSWORD'),
      disableStartTls: env('LENDLOOP_SMTP_SECURE', 'false') !== 'true',
    },
  },
];

writeFileSync(out, JSON.stringify(credentials), { mode: 0o600 });
console.log(`render-credentials: wrote ${credentials.length} credential(s)`);
