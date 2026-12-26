using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using CelularEnPc.Nucleo;

namespace CelularEnPc;

sealed class Ventana : Form
{
    const string PrimeraVez =
        "Esto se hace una sola vez en el celular.\n\n"
      + "1. Abre Ajustes, toca la lupa y busca «Número de compilación». Suele estar en «Acerca del teléfono» o «Mi teléfono».\n\n"
      + "2. Tócalo 7 veces seguidas, hasta que diga que ya eres desarrollador. Puede pedirte tu PIN.\n\n"
      + "3. Vuelve a Ajustes y busca «Depuración USB». Actívala y acepta el aviso.\n\n"
      + "4. Conecta el celular a la PC con un cable USB que sirva para pasar archivos (algunos solo cargan).\n\n"
      + "5. En el celular aparecerá una pregunta. Marca «Permitir siempre desde esta computadora» y toca Permitir.\n\n"
      + "Activa la depuración solo para usarla con tu PC. Si no la vas a usar por un tiempo, puedes apagarla en el mismo lugar.";

    static readonly Color Fondo = Color.FromArgb(244, 246, 249);
    static readonly Color Tinta = Color.FromArgb(27, 34, 44);
    static readonly Color Suave = Color.FromArgb(84, 95, 110);
    static readonly Color Azul = Color.FromArgb(29, 95, 209);
    static readonly Color Borde = Color.FromArgb(205, 212, 222);

    readonly string motor;
    readonly ProcesoAdb adb;
    readonly ConexionWifi wifi;
    readonly UltimoWifi ultimoWifi;

    readonly Punto punto = new() { Size = new Size(14, 14), Margin = new Padding(0, 7, 10, 0) };
    readonly Label titulo = new() { AutoSize = true, Font = new Font("Segoe UI Semibold", 12.5f), ForeColor = Tinta };
    readonly Label ayuda = new() { AutoSize = true, ForeColor = Suave, MaximumSize = new Size(376, 0) };
    readonly Button controlar = Boton("Ver y controlar", principal: true);
    readonly Button soloVer = Boton("Solo ver");
    readonly Button grabar = Boton("Grabar en video");
    readonly Button botonWifi = Boton("Conectar por WiFi");
    readonly Button primeraVez = Boton("¿Primera vez?");
    readonly CheckBox apagarPantalla = new()
    {
        Text = "Apagar la pantalla del celular mientras lo controlo",
        AutoSize = true, ForeColor = Tinta, Margin = new Padding(2, 10, 0, 0),
    };
    readonly Timer reloj = new() { Interval = 2000 };

    Dispositivo? actual;
    SesionScrcpy? sesion;
    bool consultando, conectandoWifi, preferirWifi, servidorPropio;

    public Ventana(string carpeta, string motor)
    {
        this.motor = motor;
        adb = new ProcesoAdb(Path.Combine(motor, "adb.exe"));
        wifi = new ConexionWifi(adb, Task.Delay);
        ultimoWifi = new UltimoWifi(Path.Combine(carpeta, "wifi.txt"));

        SuspendLayout();
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        Font = new Font("Segoe UI", 9.75f);
        Text = Programa.Nombre;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Fondo;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(440, 392);
        Controls.Add(Armar());
        ResumeLayout(true);

        controlar.Click += async (_, _) => await Abrir(Modo.Controlar);
        soloVer.Click += async (_, _) => await Abrir(Modo.SoloVer);
        grabar.Click += async (_, _) => await Abrir(Modo.Grabar);
        botonWifi.Click += async (_, _) => await CambiarWifi();
        primeraVez.Click += (_, _) => Informar(PrimeraVez);
        reloj.Tick += async (_, _) => await Actualizar();
        Shown += async (_, _) => { await Actualizar(); reloj.Start(); };
        FormClosing += AlCerrar;

        punto.Color = Borde;
        titulo.Text = "Buscando tu celular…";
        ActivarBotones();
    }

    Control Armar()
    {
        var estado = Tabla(2);
        estado.BackColor = Color.White;
        estado.Padding = new Padding(16, 14, 16, 14);
        estado.Margin = new Padding(0, 0, 0, 14);
        // Alto fijo: el texto cambia de largo y los botones no deben moverse.
        estado.AutoSize = false;
        estado.Height = 116;
        estado.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        estado.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        estado.RowStyles.Add(new RowStyle(SizeType.AutoSize));
        estado.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        titulo.Margin = new Padding(0, 0, 0, 6);
        ayuda.Margin = new Padding(0);
        estado.Controls.Add(punto, 0, 0);
        estado.Controls.Add(titulo, 1, 0);
        estado.Controls.Add(ayuda, 0, 1);
        estado.SetColumnSpan(ayuda, 2);

        var raiz = Tabla(2);
        raiz.Dock = DockStyle.Fill;
        raiz.Padding = new Padding(16);
        raiz.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        raiz.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 50));
        AgregarAncho(raiz, estado, 0);
        AgregarAncho(raiz, controlar, 1);
        raiz.Controls.Add(soloVer, 0, 2);
        raiz.Controls.Add(grabar, 1, 2);
        raiz.Controls.Add(botonWifi, 0, 3);
        raiz.Controls.Add(primeraVez, 1, 3);
        soloVer.Margin = botonWifi.Margin = new Padding(0, 8, 4, 0);
        grabar.Margin = primeraVez.Margin = new Padding(4, 8, 0, 0);
        AgregarAncho(raiz, apagarPantalla, 4);
        AgregarAncho(raiz, new Label
        {
            Text = "En la pantalla del celular: clic derecho es Atrás, clic con la rueda es Inicio y Alt + F la pone en pantalla completa.",
            AutoSize = true, ForeColor = Suave, MaximumSize = new Size(404, 0), Margin = new Padding(0, 10, 0, 0),
        }, 5);
        return raiz;
    }

    static TableLayoutPanel Tabla(int columnas) => new() { ColumnCount = columnas, Dock = DockStyle.Fill, AutoSize = true };

    static void AgregarAncho(TableLayoutPanel tabla, Control control, int fila)
    {
        tabla.Controls.Add(control, 0, fila);
        tabla.SetColumnSpan(control, 2);
    }

    static Button Boton(string texto, bool principal = false)
    {
        var b = new Button
        {
            Text = texto,
            Dock = DockStyle.Fill,
            Height = principal ? 48 : 36,
            Margin = new Padding(0),
            FlatStyle = FlatStyle.Flat,
            BackColor = principal ? Azul : Color.White,
            ForeColor = principal ? Color.White : Tinta,
            Font = principal ? new Font("Segoe UI Semibold", 12f) : new Font("Segoe UI", 9.75f),
        };
        b.FlatAppearance.BorderColor = principal ? Azul : Borde;
        if (principal)
            b.EnabledChanged += (_, _) =>
            {
                b.BackColor = b.Enabled ? Azul : Color.FromArgb(226, 231, 238);
                b.FlatAppearance.BorderColor = b.Enabled ? Azul : Borde;
            };
        return b;
    }

    async Task Actualizar()
    {
        if (consultando || conectandoWifi) return;
        consultando = true;
        try
        {
            var salida = await adb.Ejecutar("devices", "-l");
            if (salida.Contains("daemon started successfully")) servidorPropio = true;
            if (conectandoWifi || IsDisposed) return;
            actual = SalidaAdb.Elegir(SalidaAdb.LeerDispositivos(salida), preferirWifi);
            MostrarEstado();
        }
        finally { consultando = false; }
    }

    void MostrarEstado()
    {
        var aviso = Avisos.DeConexion(actual);
        punto.Color = aviso.Nivel switch
        {
            Nivel.Listo => Color.FromArgb(30, 142, 78),
            Nivel.Atencion => Color.FromArgb(214, 137, 16),
            _ => Color.FromArgb(160, 170, 183),
        };
        titulo.Text = aviso.Titulo;
        ayuda.Text = sesion == null ? aviso.Ayuda : "La pantalla de tu celular está abierta en otra ventana.";
        ActivarBotones();
    }

    void ActivarBotones()
    {
        bool listo = actual?.Estado == EstadoDispositivo.Listo && sesion == null && !conectandoWifi;
        controlar.Enabled = soloVer.Enabled = grabar.Enabled = listo;
        botonWifi.Enabled = sesion == null && !conectandoWifi;
        botonWifi.Text = conectandoWifi ? "Conectando…" : EnWifi ? "Apagar WiFi" : "Conectar por WiFi";
    }

    bool EnWifi => actual is { EsWifi: true, Estado: EstadoDispositivo.Listo };

    async Task Abrir(Modo modo)
    {
        if (actual == null || sesion != null) return;

        string? video = null;
        if (modo == Modo.Grabar)
        {
            var carpeta = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyVideos), "Celular");
            Directory.CreateDirectory(carpeta);
            video = Path.Combine(carpeta, OrdenScrcpy.NombreVideo(DateTime.Now));
        }

        var argumentos = OrdenScrcpy.Crear(modo, actual, apagarPantalla.Checked, video);
        Programa.Anotar("scrcpy " + OrdenScrcpy.Unir(argumentos));

        bool avisado = false;
        sesion = new SesionScrcpy(motor, argumentos, linea =>
        {
            Programa.Anotar("  " + linea);
            if (!linea.Contains("INJECT_EVENTS")) return;
            // La imagen funciona pero los clics no: avisar ya, sin esperar a que cierre la pantalla.
            BeginInvoke(new Action(() =>
            {
                if (avisado) return;
                avisado = true;
                Advertir(Avisos.DeScrcpy(linea, 0)!);
            }));
        });
        MostrarEstado();

        int codigo = await sesion.Fin;
        var salida = sesion.Salida;
        Programa.Anotar("scrcpy terminó con código " + codigo);
        sesion = null;
        if (IsDisposed) return;
        MostrarEstado();

        if (video != null && File.Exists(video))
            Process.Start("explorer.exe", "/select,\"" + video + "\"");

        var mensaje = Avisos.DeScrcpy(salida, codigo);
        if (mensaje != null && !avisado) Advertir(mensaje);
    }

    async Task CambiarWifi()
    {
        conectandoWifi = true;
        ActivarBotones();
        ResultadoWifi? resultado = null;
        try
        {
            if (EnWifi)
            {
                await wifi.Apagar(actual!);
                preferirWifi = false;
            }
            else
            {
                var porCable = actual is { EsWifi: false, Estado: EstadoDispositivo.Listo } ? actual : null;
                resultado = await wifi.Conectar(porCable, ultimoWifi.Leer());
                Programa.Anotar("WiFi: " + resultado.Mensaje);
                if (resultado.Conectado)
                {
                    preferirWifi = true;
                    ultimoWifi.Guardar(resultado.Direccion);
                }
            }
        }
        finally { conectandoWifi = false; }

        await Actualizar();
        ActivarBotones();
        if (resultado == null) return;
        if (resultado.Conectado) Informar(resultado.Mensaje); else Advertir(resultado.Mensaje);
    }

    async void AlCerrar(object? sender, FormClosingEventArgs e)
    {
        if (sesion != null && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            var respuesta = MessageBox.Show(this, "La pantalla de tu celular sigue abierta. ¿Quieres cerrarla también?",
                Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (respuesta != DialogResult.Yes) return;
            if (sesion != null) await sesion.Cerrar();
            sesion = null;
            Close();
            return;
        }

        reloj.Stop();
        // adb deja un servidor en segundo plano; si lo abrió este programa, también lo cierra.
        if (servidorPropio) _ = adb.Ejecutar("kill-server");
    }

    void Informar(string texto) => MessageBox.Show(this, texto, Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
    void Advertir(string texto) => MessageBox.Show(this, texto, Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);

    /// <summary>El punto de color que indica el estado.</summary>
    sealed class Punto : Control
    {
        Color color;
        public Color Color { set { color = value; Invalidate(); } }

        public Punto() => SetStyle(ControlStyles.SupportsTransparentBackColor | ControlStyles.OptimizedDoubleBuffer, true);

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            using var pincel = new SolidBrush(color);
            e.Graphics.FillEllipse(pincel, 0, 0, Width - 1, Height - 1);
        }
    }
}
