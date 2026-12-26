using CelularEnPc.Nucleo;
using Xunit;

public class AvisosPruebas
{
    static Dispositivo D(EstadoDispositivo e, bool wifi = false, string modelo = "Infinix X6528") =>
        new() { Serie = "S", Modelo = modelo, Estado = e, EsWifi = wifi };

    [Fact]
    public void Sin_celular_explica_que_hacer()
    {
        var a = Avisos.DeConexion(null);
        Assert.Equal(Nivel.Falta, a.Nivel);
        Assert.Contains("cable", a.Ayuda);
        Assert.Contains("Depuración USB", a.Ayuda);
    }

    [Fact]
    public void Sin_permiso_manda_a_mirar_el_celular()
    {
        var a = Avisos.DeConexion(D(EstadoDispositivo.SinPermiso, modelo: ""));
        Assert.Equal(Nivel.Atencion, a.Nivel);
        Assert.Contains("permiso", a.Titulo);
        Assert.Contains("Permitir", a.Ayuda);
    }

    [Fact]
    public void Sin_respuesta_pide_reconectar()
    {
        var a = Avisos.DeConexion(D(EstadoDispositivo.SinRespuesta));
        Assert.Equal(Nivel.Atencion, a.Nivel);
        Assert.Contains("vuelve a conectar", a.Ayuda);
    }

    [Theory]
    [InlineData(false, "Infinix X6528 conectado por cable")]
    [InlineData(true, "Infinix X6528 conectado por WiFi")]
    public void Listo_dice_que_celular_es_y_como_esta_conectado(bool wifi, string titulo)
    {
        var a = Avisos.DeConexion(D(EstadoDispositivo.Listo, wifi));
        Assert.Equal(Nivel.Listo, a.Nivel);
        Assert.Equal(titulo, a.Titulo);
    }

    [Fact]
    public void Cerrar_la_ventana_normalmente_no_es_un_error() =>
        Assert.Null(Avisos.DeScrcpy("INFO: Device: [INFINIX] Infinix X6528", 0));

    [Fact]
    public void Avisa_si_se_desconecto() =>
        Assert.Contains("desconectó", Avisos.DeScrcpy("WARN: Device disconnected", 2));

    [Fact]
    public void Avisa_si_el_celular_no_deja_controlar()
    {
        // Puede pasar con la imagen funcionando, así que importa aunque scrcpy termine bien.
        var texto = Avisos.DeScrcpy("[server] ERROR: Injecting input events requires the caller to have the INJECT_EVENTS permission.", 0);
        Assert.Contains("ajustes de seguridad", texto);
        Assert.Contains("reinicia", texto);
    }

    [Fact]
    public void Un_fallo_desconocido_muestra_el_error_original()
    {
        var texto = Avisos.DeScrcpy("INFO: hola\r\nERROR: Something odd happened\r\nERROR: Server connection failed\r\n", 1);
        Assert.Contains("Something odd happened", texto);
        Assert.DoesNotContain("hola", texto);
        Assert.Contains("registro.txt", texto);
    }
}
