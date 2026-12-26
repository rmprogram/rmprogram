using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using CelularEnPc.Nucleo;
using Xunit;

/// <summary>Usa programas reales pequeños (scripts de sh) en lugar de adb. Solo corre en Linux o macOS.</summary>
public class ProcesoAdbPruebas : IDisposable
{
    readonly string carpeta = Directory.CreateTempSubdirectory("celular con espacios ").FullName;
    public void Dispose() => Directory.Delete(carpeta, true);

    string Programa(string contenido)
    {
        var ruta = Path.Combine(carpeta, "adb");
        File.WriteAllText(ruta, "#!/bin/sh\n" + contenido + "\n");
        File.SetUnixFileMode(ruta, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        return ruta;
    }

    [Fact]
    public async Task Devuelve_la_salida_normal_y_los_errores()
    {
        var salida = await new ProcesoAdb(Programa("echo normal; echo fallo >&2")).Ejecutar();
        Assert.Contains("normal", salida);
        Assert.Contains("fallo", salida);
    }

    [Fact]
    public async Task Pasa_cada_argumento_entero()
    {
        var salida = await new ProcesoAdb(Programa("for a in \"$@\"; do echo \"[$a]\"; done")).Ejecutar("-s", "a b");
        Assert.Contains("[-s]", salida);
        Assert.Contains("[a b]", salida);
    }

    [Fact]
    public async Task No_se_cuelga_si_queda_un_servidor_en_segundo_plano()
    {
        // La primera vez, adb deja su servidor corriendo con la misma salida abierta.
        var reloj = Stopwatch.StartNew();
        var salida = await new ProcesoAdb(Programa("sleep 6 & echo lista")).Ejecutar();
        Assert.Contains("lista", salida);
        Assert.True(reloj.ElapsedMilliseconds < 4000, "tardó " + reloj.ElapsedMilliseconds + " ms");
    }

    [Fact]
    public async Task Corta_si_adb_no_termina()
    {
        var reloj = Stopwatch.StartNew();
        var salida = await new ProcesoAdb(Programa("echo antes; exec sleep 6"), limiteMs: 500).Ejecutar();
        Assert.Contains("antes", salida);
        Assert.True(reloj.ElapsedMilliseconds < 4000, "tardó " + reloj.ElapsedMilliseconds + " ms");
    }

    [Fact]
    public void Recuerda_la_ultima_direccion_wifi()
    {
        var archivo = Path.Combine(carpeta, "wifi.txt");
        Assert.Null(new UltimoWifi(archivo).Leer());
        new UltimoWifi(archivo).Guardar("192.168.1.15:5555");
        Assert.Equal("192.168.1.15:5555", new UltimoWifi(archivo).Leer());
    }

    [Fact]
    public void Ignora_un_archivo_danado()
    {
        var archivo = Path.Combine(carpeta, "wifi.txt");
        File.WriteAllText(archivo, "--algo raro");
        Assert.Null(new UltimoWifi(archivo).Leer());
    }

    [Fact]
    public void Si_no_puede_guardar_la_direccion_sigue_sin_fallar() =>
        new UltimoWifi(Path.Combine(carpeta, "no-existe", "wifi.txt")).Guardar("192.168.1.15:5555");
}
