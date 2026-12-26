using System;
using System.Diagnostics;
using System.Text;
using System.Threading.Tasks;

namespace CelularEnPc.Nucleo;

/// <summary>Ejecuta adb sin mostrar ninguna ventana negra.</summary>
public sealed class ProcesoAdb : IAdb
{
    readonly string ruta;
    readonly int limiteMs;

    public ProcesoAdb(string ruta, int limiteMs = 20000)
    {
        this.ruta = ruta;
        this.limiteMs = limiteMs;
    }

    public async Task<string> Ejecutar(params string[] argumentos)
    {
        var texto = new StringBuilder();
        var fin = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var finSalida = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
        var finErrores = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

        void Recibir(string? linea, TaskCompletionSource<bool> cierre)
        {
            if (linea == null) { cierre.TrySetResult(true); return; }
            lock (texto) texto.Append(linea).Append('\n');
        }

        using var p = new Process
        {
            StartInfo = new ProcessStartInfo(ruta, OrdenScrcpy.Unir(argumentos))
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            },
            EnableRaisingEvents = true,
        };
        p.OutputDataReceived += (_, e) => Recibir(e.Data, finSalida);
        p.ErrorDataReceived += (_, e) => Recibir(e.Data, finErrores);
        p.Exited += (_, _) => fin.TrySetResult(true);

        p.Start();
        p.BeginOutputReadLine();
        p.BeginErrorReadLine();

        if (await Task.WhenAny(fin.Task, Task.Delay(limiteMs)).ConfigureAwait(false) != fin.Task)
        {
            try { p.Kill(); } catch (InvalidOperationException) { /* terminó justo ahora */ }
        }

        // No esperar el cierre de la salida sin límite: el servidor de adb puede dejarla abierta.
        await Task.WhenAny(Task.WhenAll(finSalida.Task, finErrores.Task), Task.Delay(500)).ConfigureAwait(false);
        lock (texto) return texto.ToString();
    }
}
