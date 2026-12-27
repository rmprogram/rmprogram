"""
Jarvis - Etapa 1
Asistente por texto con Ollama + llamadas a herramientas (tools).
Corre 100% local. Nada de lo que escribas sale de tu maquina.

Como funciona:
  1. Tu escribes algo.
  2. Se lo pasamos al modelo (que corre en Ollama, en tu PC).
  3. Si el modelo necesita un dato (la hora, un calculo), pide usar una
     herramienta. Nosotros la ejecutamos y le devolvemos el resultado.
  4. El modelo redacta la respuesta final y te la muestra.
"""

import datetime
import ollama

# --- Configuracion ---
# Modelo que usa Ollama. El 3b va rapido y entra comodo en 6 GB de VRAM.
# Si quieres mas calidad (y tu GPU aguanta): "qwen2.5:7b" o "llama3.1:8b".
MODELO = "llama3.2:3b"

SYSTEM = (
    "Eres Jarvis, un asistente personal. Respondes en espanol, breve y al grano. "
    "Cuando necesites un dato que te den las herramientas (la hora, un calculo), "
    "usalas en vez de inventar el dato."
)


# --- Herramientas: lo que Jarvis SABE hacer ---
# Cada herramienta es una funcion normal de Python. Aqui empiezas a sumarle
# poderes: mas adelante agregas abrir programas, leer archivos, etc.

def obtener_hora() -> str:
    """Devuelve la fecha y hora actual del sistema."""
    ahora = datetime.datetime.now()
    return ahora.strftime("Es %d/%m/%Y y son las %H:%M.")


def calcular(expresion: str) -> str:
    """Resuelve una operacion matematica simple, ej: '12 * (3 + 4)'."""
    permitido = set("0123456789+-*/(). ")
    if not set(expresion) <= permitido:
        return "Solo puedo calcular con numeros y los signos + - * / ( )."
    try:
        return f"El resultado es {eval(expresion)}."
    except Exception:
        return "Esa operacion no la pude resolver."


# Mapa nombre -> funcion, para poder llamarlas por su nombre.
FUNCIONES = {
    "obtener_hora": obtener_hora,
    "calcular": calcular,
}

# Le describimos las herramientas al modelo para que sepa que existen y cuando usarlas.
HERRAMIENTAS = [
    {
        "type": "function",
        "function": {
            "name": "obtener_hora",
            "description": "Da la fecha y la hora actual.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "calcular",
            "description": "Resuelve una operacion matematica simple.",
            "parameters": {
                "type": "object",
                "properties": {
                    "expresion": {
                        "type": "string",
                        "description": "La operacion, por ejemplo '12 * (3 + 4)'",
                    }
                },
                "required": ["expresion"],
            },
        },
    },
]


def responder(mensajes):
    """Envia la conversacion a Ollama y ejecuta las herramientas si las pide."""
    respuesta = ollama.chat(model=MODELO, messages=mensajes, tools=HERRAMIENTAS)
    mensaje = respuesta["message"]

    tool_calls = mensaje.get("tool_calls")
    if tool_calls:
        mensajes.append(mensaje)  # guardamos lo que decidio el modelo
        for llamada in tool_calls:
            nombre = llamada["function"]["name"]
            args = dict(llamada["function"].get("arguments", {}) or {})
            funcion = FUNCIONES.get(nombre)
            if funcion is None:
                resultado = f"No tengo una herramienta llamada {nombre}."
            else:
                try:
                    resultado = funcion(**args)
                except TypeError:
                    resultado = funcion()
            mensajes.append({"role": "tool", "name": nombre, "content": str(resultado)})
        # Le pedimos de nuevo para que redacte la respuesta usando el resultado.
        respuesta = ollama.chat(model=MODELO, messages=mensajes, tools=HERRAMIENTAS)
        mensaje = respuesta["message"]

    mensajes.append(mensaje)
    return mensaje["content"]


def main():
    print("Jarvis (etapa 1) listo. Escribe 'salir' para terminar.\n")
    mensajes = [{"role": "system", "content": SYSTEM}]
    while True:
        try:
            tu = input("Tu: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nHasta luego.")
            break
        if tu.lower() in {"salir", "exit", "quit"}:
            print("Hasta luego.")
            break
        if not tu:
            continue
        mensajes.append({"role": "user", "content": tu})
        try:
            salida = responder(mensajes)
        except Exception as e:
            print(f"[error] {e}")
            print("Revisa que Ollama este corriendo y que el modelo este descargado.")
            continue
        print(f"Jarvis: {salida}\n")


if __name__ == "__main__":
    main()
