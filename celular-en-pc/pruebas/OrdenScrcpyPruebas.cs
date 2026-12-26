using System;
using CelularEnPc.Nucleo;
using Xunit;

public class OrdenScrcpyPruebas
{
    static readonly Dispositivo Cable = new() { Serie = "ABC", Modelo = "Infinix X6528" };
    static readonly Dispositivo Wifi = new() { Serie = "192.168.1.15:5555", Modelo = "Infinix X6528", EsWifi = true };

    [Fact]
    public void Usa_el_celular_elegido()
    {
        var a = OrdenScrcpy.Crear(Modo.Controlar, Cable, false, null);
        Assert.Contains("--serial=ABC", a);
        Assert.Contains("--window-title=Infinix X6528", a);
    }

    [Fact]
    public void Al_controlar_evita_que_el_celular_se_bloquee_solo()
    {
        var a = OrdenScrcpy.Crear(Modo.Controlar, Cable, false, null);
        Assert.Contains("--keep-active", a);
        Assert.DoesNotContain("--no-control", a);
        Assert.DoesNotContain("--turn-screen-off", a);
    }

    [Fact]
    public void Apaga_la_pantalla_del_celular_si_se_pide() =>
        Assert.Contains("--turn-screen-off", OrdenScrcpy.Crear(Modo.Controlar, Cable, true, null));

    [Fact]
    public void Solo_ver_no_manda_opciones_que_scrcpy_rechaza_sin_control()
    {
        var a = OrdenScrcpy.Crear(Modo.SoloVer, Cable, true, null);
        Assert.Contains("--no-control", a);
        Assert.DoesNotContain("--turn-screen-off", a);
        Assert.DoesNotContain("--keep-active", a);
    }

    [Fact]
    public void Graba_con_sonido_que_abre_en_windows()
    {
        var a = OrdenScrcpy.Crear(Modo.Grabar, Cable, false, @"C:\Users\Ana\Videos\a.mp4");
        Assert.Contains(@"--record=C:\Users\Ana\Videos\a.mp4", a);
        Assert.Contains("--audio-codec=aac", a);
    }

    [Fact]
    public void Por_wifi_baja_la_calidad_para_que_vaya_fluido()
    {
        Assert.Contains("--video-bit-rate=4M", OrdenScrcpy.Crear(Modo.Controlar, Wifi, false, null));
        Assert.DoesNotContain("--video-bit-rate=4M", OrdenScrcpy.Crear(Modo.Controlar, Cable, false, null));
    }

    [Fact]
    public void Si_no_se_conoce_el_modelo_pone_un_titulo_general() =>
        Assert.Contains("--window-title=Mi celular", OrdenScrcpy.Crear(Modo.Controlar, new Dispositivo { Serie = "ABC" }, false, null));

    [Fact]
    public void El_video_lleva_la_fecha_en_el_nombre() =>
        Assert.Equal("celular_2026-03-05_07-08-09.mp4", OrdenScrcpy.NombreVideo(new DateTime(2026, 3, 5, 7, 8, 9)));

    // Reglas con las que Windows separa los argumentos de un programa.
    [Theory]
    [InlineData("devices", "devices")]
    [InlineData("--record=C:\\Mis Videos\\a.mp4", "\"--record=C:\\Mis Videos\\a.mp4\"")]
    [InlineData("C:\\Mis Videos\\", "\"C:\\Mis Videos\\\\\"")]
    [InlineData("a\"b", "\"a\\\"b\"")]
    [InlineData("", "\"\"")]
    public void Protege_los_espacios_y_comillas(string argumento, string esperado) =>
        Assert.Equal(esperado, OrdenScrcpy.Unir(argumento));

    [Fact]
    public void Une_varios_argumentos() => Assert.Equal("-s ABC \"a b\"", OrdenScrcpy.Unir("-s", "ABC", "a b"));
}
