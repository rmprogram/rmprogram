# Mi celular en la PC

Programa para Windows 10 y 11 (64 bits) que muestra la pantalla de un celular Android en la PC y permite controlarla
con el mouse y el teclado, por cable USB o por WiFi. Es una ventana en español sobre
[scrcpy](https://github.com/Genymobile/scrcpy), que hace la transmisión.

Las instrucciones de uso están en [LEEME.txt](LEEME.txt).

## Crear el ZIP

En Linux, macOS o Git Bash, con el SDK de .NET 8, `curl` y Python 3:

```bash
./empaquetar.sh
```

Compila el programa, descarga scrcpy desde su página oficial, comprueba su huella SHA-256 y deja
`dist/Mi-celular-en-la-PC.zip`. Para cambiar de versión de scrcpy, edita `VERSION` y `HUELLA` en el script
con los datos de su [página para Windows](https://github.com/Genymobile/scrcpy/blob/master/doc/windows.md).

## Pruebas

```bash
dotnet test pruebas
```

Cubren `src/Nucleo`: lectura de la salida de `adb`, órdenes para scrcpy, conexión por WiFi y mensajes de error.
Se ejecutan en Linux o macOS porque algunas usan scripts de `sh`. La ventana (`src/Ventana.cs`) no tiene pruebas automáticas.
