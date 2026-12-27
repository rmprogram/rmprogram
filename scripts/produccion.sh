#!/usr/bin/env bash
# Actualiza la base y deja corriendo la API, el bot y su tarea diaria. Si uno se cae, se detiene todo para que el servicio reinicie.
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_ENV=production
node --import tsx packages/db/src/migrate-cli.ts
exec node_modules/.bin/concurrently --kill-others --names api,bot,diario \
  "node --import tsx apps/api/src/index.ts" \
  "node --import tsx apps/bot/src/cli.ts worker" \
  "bash scripts/diario.sh"
