#!/usr/bin/env bash
# Compila el programa y arma dist/Mi-celular-en-la-PC.zip con scrcpy incluido.
set -euo pipefail
cd "$(dirname "$0")"

VERSION=5.2
HUELLA=f5f70ed1f7fa09577f1b6d79743623bfd52f325c5e4d3c37eec6771d8234e0fa
NOMBRE=scrcpy-win64-v$VERSION

mkdir -p dist
if ! echo "$HUELLA  dist/$NOMBRE.zip" | sha256sum --check --status 2>/dev/null; then
    curl -fL --retry 3 -o "dist/$NOMBRE.zip" \
        "https://github.com/Genymobile/scrcpy/releases/download/v$VERSION/$NOMBRE.zip"
    echo "$HUELLA  dist/$NOMBRE.zip" | sha256sum --check
fi

dotnet build src -c Release -v quiet

python3 -I - "dist/$NOMBRE.zip" "$NOMBRE/" <<'PY'
import sys, zipfile
scrcpy, prefijo = sys.argv[1:]
raiz = "Mi celular en la PC/"
exe = "Mi celular en la PC.exe"
# Estos accesos directos de scrcpy no hacen falta: el programa los reemplaza.
sobran = {"open_a_terminal_here.bat", "scrcpy-noconsole.vbs"}

with zipfile.ZipFile("dist/Mi-celular-en-la-PC.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for nombre in (exe, exe + ".config"):
        z.write("src/bin/Release/net48/" + nombre, raiz + nombre)
    # Con BOM y saltos de línea de Windows, para que el Bloc de notas muestre bien las tildes.
    texto = open("LEEME.txt", encoding="utf-8").read().replace("\n", "\r\n")
    z.writestr(raiz + "LEEME.txt", texto.encode("utf-8-sig"))
    with zipfile.ZipFile(scrcpy) as s:
        for i in s.infolist():
            nombre = i.filename[len(prefijo):]
            if nombre and nombre not in sobran:
                z.writestr(raiz + "motor/" + nombre, s.read(i))
PY
echo "Listo: dist/Mi-celular-en-la-PC.zip"
