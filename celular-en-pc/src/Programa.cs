using System;
using System.IO;
using System.Windows.Forms;

namespace CelularEnPc;

static class Programa
{
    public const string Nombre = "Mi celular en la PC";

    static readonly string Carpeta = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Registro = Path.Combine(Carpeta, "registro.txt");

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.ThreadException += (_, e) =>
        {
            Anotar(e.Exception.ToString());
            MessageBox.Show("Ocurrió un error inesperado:\n\n" + e.Exception.Message
                + "\n\nEl detalle está en registro.txt, en la carpeta del programa.",
                Nombre, MessageBoxButtons.OK, MessageBoxIcon.Error);
        };

        var motor = Path.Combine(Carpeta, "motor");
        foreach (var archivo in new[] { "scrcpy.exe", "scrcpy-server", "adb.exe" })
        {
            if (File.Exists(Path.Combine(motor, archivo))) continue;
            // Pasa al abrir el programa desde dentro del ZIP: Windows copia solo el .exe.
            MessageBox.Show("Falta el archivo motor\\" + archivo + ".\n\n"
                + "Si abriste el programa desde el ZIP, primero extráelo: clic derecho sobre el ZIP, "
                + "«Extraer todo», y abre el programa desde la carpeta nueva.",
                Nombre, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }

        Application.Run(new Ventana(Carpeta, motor));
    }

    /// <summary>Agrega una línea a registro.txt, que sirve para averiguar qué falló.</summary>
    public static void Anotar(string texto)
    {
        try { File.AppendAllText(Registro, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + texto + Environment.NewLine); }
        catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
    }
}
