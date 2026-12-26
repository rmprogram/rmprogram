using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace CelularEnPc.Nucleo;

public enum EstadoDispositivo { Listo, SinPermiso, SinRespuesta }

public sealed class Dispositivo
{
    public string Serie = "";
    public string Modelo = "";
    public EstadoDispositivo Estado;
    public bool EsWifi;
}

public enum Modo { Controlar, SoloVer, Grabar }

public enum Nivel { Falta, Atencion, Listo }

/// <summary>Lo que la ventana le muestra a la persona.</summary>
public sealed class Aviso
{
    public Nivel Nivel;
    public string Titulo = "";
    public string Ayuda = "";
}

public interface IAdb
{
    /// <summary>Ejecuta adb y devuelve todo lo que escribió (salida normal y errores).</summary>
    Task<string> Ejecutar(params string[] argumentos);
}
