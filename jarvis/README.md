# Jarvis - Etapa 1 (Python, local y privado)

Asistente por texto que corre 100% en tu maquina usando Ollama.
Ya sabe usar "herramientas": le preguntas la hora o un calculo y las resuelve
de verdad, no las inventa. Esta es la base sobre la que luego le agregamos voz.

## Lo que necesitas instalar (una sola vez)

1. **Ollama** (el motor que corre el modelo). Descargalo de https://ollama.com,
   instalalo, y queda corriendo solo en segundo plano.

2. **El modelo.** Abre una terminal (CMD o PowerShell en Windows) y baja el modelo:

   ```
   ollama pull llama3.2:3b
   ```

   Ese pesa poco y entra comodo en tu GPU de 6 GB. Si luego quieres mas calidad
   y tu GPU aguanta, puedes probar `ollama pull qwen2.5:7b` y cambiar el nombre
   del modelo arriba en `main.py` (la linea `MODELO = ...`).

3. **Python 3.10 o mas nuevo.** Comprueba con `python --version`.

4. **La libreria.** Parado en esta carpeta, en la terminal:

   ```
   pip install -r requirements.txt
   ```

## Como lo corres

Con Ollama corriendo (paso 1), en esta carpeta:

```
python main.py
```

Vas a ver `Tu: `. Escribe y presiona Enter. Para salir, escribe `salir`.

## Pruebalo con esto

- "Hola, quien eres?"  -> contesta normal.
- "Que hora es?"       -> usa la herramienta de la hora.
- "Cuanto es 12 por (3 + 4)?" -> usa la herramienta de calcular.

Si ves que resuelve la hora y el calculo con datos reales, la etapa 1 quedo bien.

## Si algo falla

- **"connection refused" o un error de conexion:** Ollama no esta corriendo.
  Abre la app de Ollama, o en terminal ejecuta `ollama serve`.
- **"model not found":** te falto bajar el modelo. Corre `ollama pull llama3.2:3b`.
- **Va muy lento:** cambia el modelo a uno mas chico, o cierra programas que
  esten usando la GPU (juegos, Chrome con muchas pestanas).

## Que sigue (etapa 2 en adelante)

1. Mas herramientas: abrir programas, leer un archivo, buscar algo.
2. Voz: que te escuche (Whisper) y te conteste hablando (Piper).
3. Palabra clave: que se active diciendo "Jarvis".

Cuando esta etapa te funcione, avisame y seguimos con la siguiente.
