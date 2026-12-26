using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using CelularEnPc.Nucleo;

namespace CelularEnPc;

/// <summary>Una pantalla del celular abierta en la PC.</summary>
sealed class SesionScrcpy
{
    readonly Process proceso;
    readonly StringBuilder texto = new();

    /// <summary>Termina con el código de salida cuando se cierra la pantalla.</summary>
    public Task<int> Fin { get; }

    public string Salida { get { lock (texto) return texto.ToString(); } }

    public SesionScrcpy(string motor, string[] argumentos, Action<string> alRecibirLinea)
    {
        var fin = new TaskCompletionSource<int>(TaskCreationOptions.RunContinuationsAsynchronously);
        Fin = fin.Task;

        void Recibir(string? linea)
        {
            if (string.IsNullOrEmpty(linea)) return;
            lock (texto) texto.AppendLine(linea);
            alRecibirLinea(linea!);
        }

        proceso = new Process
        {
            StartInfo = new ProcessStartInfo(Path.Combine(motor, "scrcpy.exe"), OrdenScrcpy.Unir(argumentos))
            {
                WorkingDirectory = motor,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8,
            },
            EnableRaisingEvents = true,
        };
        proceso.OutputDataReceived += (_, e) => Recibir(e.Data);
        proceso.ErrorDataReceived += (_, e) => Recibir(e.Data);
        proceso.Exited += async (_, _) =>
        {
            // Las últimas líneas (las del error) pueden llegar un instante después del cierre.
            await Task.Delay(200);
            fin.TrySetResult(proceso.ExitCode);
        };
        proceso.Start();
        proceso.BeginOutputReadLine();
        proceso.BeginErrorReadLine();
    }

    /// <summary>Cierra la pantalla como si se pulsara la X, para que un video en curso quede bien guardado.</summary>
    public async Task Cerrar()
    {
        EnumWindows((ventana, _) =>
        {
            GetWindowThreadProcessId(ventana, out int dueño);
            if (dueño == proceso.Id && IsWindowVisible(ventana)) PostMessage(ventana, WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
            return true;
        }, IntPtr.Zero);
        await Task.WhenAny(Fin, Task.Delay(5000));
    }

    const int WM_CLOSE = 0x0010;

    delegate bool RecorrerVentanas(IntPtr ventana, IntPtr dato);

    [DllImport("user32.dll")]
    static extern bool EnumWindows(RecorrerVentanas accion, IntPtr dato);

    [DllImport("user32.dll")]
    static extern int GetWindowThreadProcessId(IntPtr ventana, out int proceso);

    [DllImport("user32.dll")]
    static extern bool IsWindowVisible(IntPtr ventana);

    [DllImport("user32.dll")]
    static extern bool PostMessage(IntPtr ventana, int mensaje, IntPtr w, IntPtr l);
}
