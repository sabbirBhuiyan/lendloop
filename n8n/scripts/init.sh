#!/bin/sh
# First-boot provisioning for n8n (runs in the one-shot `n8n-init` container).
#
#  1. n8n 3.x seeds its data-encryption keys on `n8n start`, not in CLI
#     commands, so start it once (unexposed), wait for health, stop it.
#  2. Render the SMTP credential from environment variables into a temp
#     file, import it (n8n encrypts it at rest), delete the file. The SMTP
#     password never touches the repository or the workflow JSON.
#  3. Import the workflows from n8n/workflows and activate them.
#
# Idempotent: fixed ids mean a re-run updates in place.
set -eu

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "n8n-init: bootstrapping n8n database and encryption keys"
n8n start >"$TMP_DIR/bootstrap.log" 2>&1 &
N8N_PID=$!
ready=0
for _ in $(seq 1 90); do
  if wget -qO- http://127.0.0.1:5678/healthz >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
kill "$N8N_PID" 2>/dev/null || true
wait "$N8N_PID" 2>/dev/null || true
if [ "$ready" -ne 1 ]; then
  echo "n8n-init: n8n did not become healthy; last log lines:" >&2
  tail -n 40 "$TMP_DIR/bootstrap.log" >&2
  exit 1
fi

node /opt/lendloop/scripts/render-credentials.mjs "$TMP_DIR/credentials.json"
n8n import:credentials --input="$TMP_DIR/credentials.json"

n8n import:workflow --separate --input=/opt/lendloop/workflows
# Publish (activate) each workflow. The error handler is published too so it
# can be referenced as the error workflow of the others.
for id in lendloopErrorWf1 lendloopNotifyWf lendloopRemindWf; do
  n8n publish:workflow --id="$id"
done

echo "n8n-init: credentials and workflows imported and published"
