#!/usr/bin/env bash
# Corre "bot daily" una vez al día a la hora BOT_DAILY_AT (UTC). Si falla, lo intenta al día siguiente.
set -uo pipefail
cd "$(dirname "$0")/.."
at=${BOT_DAILY_AT:-09:00}
date -u -d "today $at" > /dev/null || { echo "BOT_DAILY_AT no es una hora válida: $at"; exit 1; }
while true; do
  now=$(date -u +%s)
  next=$(date -u -d "today $at" +%s)
  [ "$next" -gt "$now" ] || next=$((next + 86400))
  sleep $((next - now))
  echo "Creación diaria: empieza."
  node --import tsx apps/bot/src/cli.ts daily && echo "Creación diaria: lista." || echo "Creación diaria: falló, se repite mañana."
done
