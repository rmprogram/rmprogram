using System;
using System.Linq;

namespace CelularEnPc.Nucleo;

/// <summary>Convierte el estado de la conexión y los errores en mensajes que se entiendan.</summary>
public static class Avisos
{
    public static Aviso DeConexion(Dispositivo? d)
    {
        if (d == null)
            return new Aviso
            {
                Nivel = Nivel.Falta,
                Titulo = "No encuentro tu celular",
                Ayuda = "Conéctalo con el cable USB y activa la Depuración USB. Si es la primera vez, abre «¿Primera vez?» y sigue los pasos.",
            };

        switch (d.Estado)
        {
            case EstadoDispositivo.SinPermiso:
                return new Aviso
                {
                    Nivel = Nivel.Atencion,
                    Titulo = "Falta el permiso en tu celular",
                    Ayuda = "Desbloquea el celular, marca «Permitir siempre desde esta computadora» y toca Permitir. Si no aparece nada, desconecta y conecta el cable.",
                };
            case EstadoDispositivo.SinRespuesta:
                return new Aviso
                {
                    Nivel = Nivel.Atencion,
                    Titulo = "El celular no responde",
                    Ayuda = d.EsWifi
                        ? "Se perdió la conexión WiFi. Revisa que ambos sigan en la misma red y vuelve a conectar."
                        : "Desconecta el cable y vuelve a conectar. Si sigue igual, prueba con otro cable u otro puerto USB.",
                };
            default:
                return new Aviso
                {
                    Nivel = Nivel.Listo,
                    Titulo = (d.Modelo.Length > 0 ? d.Modelo : "Celular") + (d.EsWifi ? " conectado por WiFi" : " conectado por cable"),
                    Ayuda = "Todo listo. Pulsa «Ver y controlar».",
                };
        }
    }

    /// <summary>Explica cómo terminó scrcpy. Devuelve null si no hay nada que avisar.</summary>
    public static string? DeScrcpy(string salida, int codigo)
    {
        if (salida.Contains("INJECT_EVENTS"))
            return "El celular muestra la pantalla pero no deja controlarla.\n\n"
                 + "En Opciones de desarrollador activa también «Depuración USB (ajustes de seguridad)» "
                 + "o una opción parecida que permita simular toques, reinicia el celular y prueba otra vez.";

        if (codigo == 0) return null;

        if (codigo == 2)
            return "Se desconectó el celular. Revisa el cable o el WiFi y vuelve a abrir la pantalla.";

        var errores = salida.Split('\n').Select(l => l.Trim()).Where(l => l.Contains("ERROR")).Take(4);
        return "No se pudo abrir la pantalla del celular.\n\n" + string.Join("\n", errores)
             + "\n\nEl detalle completo está en registro.txt, en la carpeta del programa.";
    }
}
