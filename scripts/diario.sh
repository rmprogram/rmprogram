#!/usr/bin/env bash
# Corre "bot daily" una vez al día a la hora BOT_DAILY_AT (UTC). Si falla, lo intenta al día siguiente.
set -uo pipefail
cd "$(dirname "$0")/.."
at=${BOT_DAILY_AT:-09:00}
date -u -d "today $at" > /dev/null || { echo "BOT_DAILY_AT no es una hora válida: $at"; exit 1; }
# Al apagar, avisa a lo que esté corriendo y lo espera.
hijo=
trap 'kill "$hijo" 2>/dev/null; wait "$hijo"; exit 0' TERM INT
while true; do
  now=$(date -u +%s)
  next=$(date -u -d "today $at" +%s)
  [ "$next" -gt "$now" ] || next=$((next + 86400))
  sleep $((next - now)) & hijo=$!; wait "$hijo"
  echo "Creación diaria: empieza."
  node --import tsx apps/bot/src/cli.ts daily & hijo=$!
  wait "$hijo" && echo "Creación diaria: lista." || echo "Creación diaria: falló, se repite mañana."
done
