using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace CelularEnPc.Nucleo;

/// <summary>Interpreta lo que escribe adb, el programa que habla con el celular.</summary>
public static class SalidaAdb
{
    public static List<Dispositivo> LeerDispositivos(string salida)
    {
        var lista = new List<Dispositivo>();
        bool enLista = false;
        foreach (var linea in salida.Split('\n').Select(l => l.Trim()))
        {
            if (linea.StartsWith("List of devices", StringComparison.Ordinal)) { enLista = true; continue; }
            if (!enLista || linea.Length == 0 || linea.StartsWith("*", StringComparison.Ordinal)) continue;

            var partes = Regex.Split(linea, @"\s+");
            if (partes.Length < 2) continue;

            var modelo = partes.FirstOrDefault(p => p.StartsWith("model:", StringComparison.Ordinal));
            lista.Add(new Dispositivo
            {
                Serie = partes[0],
                Estado = LeerEstado(partes[1]),
                Modelo = modelo == null ? "" : modelo.Substring("model:".Length).Replace('_', ' '),
                EsWifi = partes[0].Contains(":") || partes[0].Contains("._adb-tls-connect"),
            });
        }
        return lista;
    }

    static EstadoDispositivo LeerEstado(string palabra) => palabra switch
    {
        "device" => EstadoDispositivo.Listo,
        "unauthorized" or "authorizing" => EstadoDispositivo.SinPermiso,
        _ => EstadoDispositivo.SinRespuesta,
    };

    /// <summary>Primero uno que esté listo; si hay empate, el que está por cable (o por WiFi, si se pide).</summary>
    public static Dispositivo? Elegir(List<Dispositivo> lista, bool preferirWifi = false) =>
        lista.OrderBy(d => d.Estado).ThenBy(d => d.EsWifi != preferirWifi).FirstOrDefault();

    /// <summary>Busca la IP del WiFi en la salida de "ip route" del celular.</summary>
    public static string? LeerIpWifi(string rutas)
    {
        var m = Regex.Match(rutas, @"\bdev\s+(?:\S*wlan\S*|ap\S*)\s.*?\bsrc\s+(\d{1,3}(?:\.\d{1,3}){3})");
        return m.Success ? m.Groups[1].Value : null;
    }
}
