using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace CelularEnPc.Nucleo;

/// <summary>Arma la orden con la que se abre scrcpy.</summary>
public static class OrdenScrcpy
{
    public static string[] Crear(Modo modo, Dispositivo d, bool apagarPantalla, string? video)
    {
        var a = new List<string>
        {
            "--serial=" + d.Serie,
            "--window-title=" + (d.Modelo.Length > 0 ? d.Modelo : "Mi celular"),
        };

        if (d.EsWifi) a.Add("--video-bit-rate=4M");

        if (modo == Modo.SoloVer)
        {
            // Sin control, scrcpy no acepta ni apagar la pantalla ni mantenerla activa.
            a.Add("--no-control");
        }
        else
        {
            a.Add("--keep-active");
            if (apagarPantalla) a.Add("--turn-screen-off");
        }

        if (modo == Modo.Grabar)
        {
            a.Add("--record=" + video);
            // Por defecto usa Opus, que muchos programas de Windows no reproducen dentro de un MP4.
            a.Add("--audio-codec=aac");
        }

        return a.ToArray();
    }

    public static string NombreVideo(DateTime cuando) =>
        "celular_" + cuando.ToString("yyyy-MM-dd_HH-mm-ss", CultureInfo.InvariantCulture) + ".mp4";

    /// <summary>Une los argumentos en una sola línea con las reglas de comillas de Windows.</summary>
    public static string Unir(params string[] argumentos) => string.Join(" ", argumentos.Select(Proteger));

    static string Proteger(string a)
    {
        if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;

        var s = new StringBuilder("\"");
        int barras = 0;
        foreach (char c in a)
        {
            if (c == '\\') { barras++; continue; }
            // Las barras solo se duplican si van justo antes de una comilla.
            s.Append('\\', c == '"' ? barras * 2 + 1 : barras).Append(c);
            barras = 0;
        }
        return s.Append('\\', barras * 2).Append('"').ToString();
    }
}
