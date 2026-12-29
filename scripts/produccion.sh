#!/usr/bin/env bash
# Actualiza la base y deja corriendo la API, el bot y su tarea diaria. Si uno se cae, se detiene todo para que el servicio reinicie.
set -euo pipefail
cd "$(dirname "$0")/.."
export NODE_ENV=production
node --import tsx packages/db/src/migrate-cli.ts

procesos=()
pedido=
avisado=
# Una sola vez: con la segunda señal el bot corta sin esperar.
detener() { [ -n "$avisado" ] || { avisado=1; kill "${procesos[@]}" 2>/dev/null || true; }; }
# Al publicar otra versión llega TERM: se avisa a los tres y se espera a que terminen lo que tienen en curso.
trap 'pedido=1; detener' TERM INT

node --import tsx apps/api/src/index.ts & procesos+=($!)
node --import tsx apps/bot/src/cli.ts worker & procesos+=($!)
bash scripts/diario.sh & procesos+=($!)

wait -n || true
detener
while [ -n "$(jobs -pr)" ]; do wait || true; done
[ -n "$pedido" ] || { echo 'Se cayó uno de los procesos: se detiene todo.' >&2; exit 1; }
