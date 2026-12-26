using System.Collections.Generic;
using CelularEnPc.Nucleo;
using Xunit;

public class SalidaAdbPruebas
{
    const string Usb = "0987654321ABCDEF       device product:X6528-OP model:Infinix_X6528 device:Infinix-X6528 transport_id:1";
    const string Wifi = "192.168.1.15:5555      device product:X6528-OP model:Infinix_X6528 device:Infinix-X6528 transport_id:4";

    static string Lista(params string[] lineas) =>
        "List of devices attached\r\n" + string.Join("\r\n", lineas) + "\r\n\r\n";

    [Fact]
    public void Lee_un_celular_por_cable()
    {
        var d = Assert.Single(SalidaAdb.LeerDispositivos(Lista(Usb)));
        Assert.Equal("0987654321ABCDEF", d.Serie);
        Assert.Equal("Infinix X6528", d.Modelo);
        Assert.Equal(EstadoDispositivo.Listo, d.Estado);
        Assert.False(d.EsWifi);
    }

    [Fact]
    public void Sin_celulares_devuelve_lista_vacia() =>
        Assert.Empty(SalidaAdb.LeerDispositivos(Lista()));

    [Fact]
    public void Ignora_los_mensajes_de_arranque_de_adb()
    {
        var salida = "* daemon not running; starting now at tcp:5037\r\n* daemon started successfully\r\n" + Lista(Usb);
        Assert.Single(SalidaAdb.LeerDispositivos(salida));
    }

    [Fact]
    public void Ignora_errores_que_no_son_la_lista() =>
        Assert.Empty(SalidaAdb.LeerDispositivos("error: cannot connect to daemon\r\n"));

    [Theory]
    [InlineData("unauthorized", EstadoDispositivo.SinPermiso)]
    [InlineData("authorizing", EstadoDispositivo.SinPermiso)]
    [InlineData("offline", EstadoDispositivo.SinRespuesta)]
    [InlineData("recovery", EstadoDispositivo.SinRespuesta)]
    public void Reconoce_celulares_que_todavia_no_sirven(string palabra, EstadoDispositivo esperado)
    {
        var d = Assert.Single(SalidaAdb.LeerDispositivos(Lista("0987654321ABCDEF       " + palabra + " transport_id:2")));
        Assert.Equal(esperado, d.Estado);
        Assert.Equal("", d.Modelo);
    }

    [Theory]
    [InlineData("192.168.1.15:5555")]
    [InlineData("adb-0987654321ABCDEF-aBcDeF._adb-tls-connect._tcp")]
    public void Reconoce_la_conexion_por_wifi(string serie) =>
        Assert.True(Assert.Single(SalidaAdb.LeerDispositivos(Lista(serie + "  device model:Infinix_X6528"))).EsWifi);

    [Fact]
    public void Prefiere_el_cable_cuando_el_mismo_celular_aparece_dos_veces() =>
        Assert.Equal("0987654321ABCDEF", SalidaAdb.Elegir(SalidaAdb.LeerDispositivos(Lista(Wifi, Usb)))!.Serie);

    [Fact]
    public void Despues_de_pasar_a_wifi_prefiere_wifi_aunque_siga_el_cable() =>
        Assert.Equal("192.168.1.15:5555", SalidaAdb.Elegir(SalidaAdb.LeerDispositivos(Lista(Usb, Wifi)), preferirWifi: true)!.Serie);

    [Fact]
    public void Prefiere_un_celular_listo_aunque_sea_por_wifi() =>
        Assert.Equal("192.168.1.15:5555", SalidaAdb.Elegir(SalidaAdb.LeerDispositivos(Lista("0987654321ABCDEF offline", Wifi)))!.Serie);

    [Fact]
    public void Prefiere_el_que_espera_permiso_antes_que_el_que_no_responde() =>
        Assert.Equal("B", SalidaAdb.Elegir(SalidaAdb.LeerDispositivos(Lista("A offline", "B unauthorized")))!.Serie);

    [Fact]
    public void Sin_celulares_no_elige_nada() => Assert.Null(SalidaAdb.Elegir(new List<Dispositivo>()));

    [Theory]
    // El celular también puede tener datos móviles: esa IP no sirve.
    [InlineData("10.20.30.0/24 dev rmnet_data0 proto kernel scope link src 10.20.30.5\n192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.15\n", "192.168.1.15")]
    // La PC conectada al internet compartido del celular.
    [InlineData("192.168.43.0/24 dev ap0 proto kernel scope link src 192.168.43.1 \r\n", "192.168.43.1")]
    [InlineData("10.20.30.0/24 dev rmnet_data0 proto kernel scope link src 10.20.30.5\n", null)]
    [InlineData("", null)]
    public void Encuentra_la_ip_del_wifi(string rutas, string? esperada) =>
        Assert.Equal(esperada, SalidaAdb.LeerIpWifi(rutas));
}
