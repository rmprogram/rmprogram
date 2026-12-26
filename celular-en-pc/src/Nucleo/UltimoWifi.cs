using System;
using System.IO;
using System.Text.RegularExpressions;

namespace CelularEnPc.Nucleo;

/// <summary>Guarda la última dirección WiFi del celular para no necesitar el cable cada vez.</summary>
public sealed class UltimoWifi
{
    readonly string archivo;

    public UltimoWifi(string archivo) => this.archivo = archivo;

    public string? Leer()
    {
        try
        {
            var texto = File.ReadAllText(archivo).Trim();
            return Regex.IsMatch(texto, @"^\d{1,3}(\.\d{1,3}){3}:\d{1,5}$") ? texto : null;
        }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { return null; }
    }

    public void Guardar(string direccion)
    {
        // Si la carpeta es de solo lectura se pierde la comodidad, no la conexión.
        try { File.WriteAllText(archivo, direccion); }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
    }
}
