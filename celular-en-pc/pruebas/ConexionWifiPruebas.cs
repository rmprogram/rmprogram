using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using CelularEnPc.Nucleo;
using Xunit;

public class ConexionWifiPruebas
{
    /// <summary>adb simulado: contesta según el argumento y recuerda lo que se le pidió.</summary>
    sealed class AdbSimulado : IAdb
    {
        public readonly List<string> Pedidos = new();
        public Func<string, string> Responder = _ => "";
        public Task<string> Ejecutar(params string[] a)
        {
            var pedido = string.Join(" ", a);
            Pedidos.Add(pedido);
            return Task.FromResult(Responder(pedido));
        }
    }

    const string Rutas = "192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.15\n";
    static readonly Dispositivo Cable = new() { Serie = "ABC", Modelo = "Infinix X6528" };
    readonly AdbSimulado adb = new();
    ConexionWifi Nueva() => new(adb, _ => Task.CompletedTask);

    [Fact]
    public async Task Con_cable_activa_el_wifi_y_se_conecta()
    {
        adb.Responder = p => p.Contains("ip route") ? Rutas : p.StartsWith("connect") ? "connected to 192.168.1.15:5555" : "";
        var r = await Nueva().Conectar(Cable, null);
        Assert.True(r.Conectado);
        Assert.Equal("192.168.1.15:5555", r.Direccion);
        Assert.Contains("desconectar el cable", r.Mensaje);
        Assert.Equal(new[] { "-s ABC shell ip route", "-s ABC tcpip 5555", "connect 192.168.1.15:5555" }, adb.Pedidos);
    }

    [Fact]
    public async Task Reintenta_porque_el_celular_tarda_en_cambiar_de_modo()
    {
        int intentos = 0;
        adb.Responder = p => p.Contains("ip route") ? Rutas
            : p.StartsWith("connect") ? (++intentos < 3 ? "cannot connect to 192.168.1.15:5555: refused" : "already connected to 192.168.1.15:5555") : "";
        Assert.True((await Nueva().Conectar(Cable, null)).Conectado);
        Assert.Equal(3, intentos);
    }

    [Fact]
    public async Task Si_el_celular_no_tiene_wifi_lo_dice_y_no_cambia_nada()
    {
        var r = await Nueva().Conectar(Cable, null);
        Assert.False(r.Conectado);
        Assert.Contains("misma red", r.Mensaje);
        Assert.DoesNotContain(adb.Pedidos, p => p.Contains("tcpip"));
    }

    [Fact]
    public async Task Sin_cable_usa_la_ultima_direccion()
    {
        adb.Responder = _ => "connected to 192.168.1.15:5555";
        var r = await Nueva().Conectar(null, "192.168.1.15:5555");
        Assert.True(r.Conectado);
        Assert.Equal(new[] { "connect 192.168.1.15:5555" }, adb.Pedidos);
    }

    [Fact]
    public async Task Sin_cable_ni_direccion_anterior_pide_el_cable()
    {
        var r = await Nueva().Conectar(null, null);
        Assert.False(r.Conectado);
        Assert.Contains("cable", r.Mensaje);
        Assert.Empty(adb.Pedidos);
    }

    [Fact]
    public async Task Si_la_direccion_anterior_ya_no_sirve_pide_el_cable()
    {
        adb.Responder = _ => "failed to connect to 192.168.1.15:5555";
        var r = await Nueva().Conectar(null, "192.168.1.15:5555");
        Assert.False(r.Conectado);
        Assert.Contains("cable", r.Mensaje);
    }

    [Fact]
    public async Task Si_la_red_bloquea_la_conexion_deja_el_celular_como_estaba()
    {
        adb.Responder = p => p.Contains("ip route") ? Rutas : p.StartsWith("connect") ? "failed to connect" : "";
        var r = await Nueva().Conectar(Cable, null);
        Assert.False(r.Conectado);
        Assert.Contains("red", r.Mensaje);
        Assert.Equal("-s ABC usb", adb.Pedidos.Last());
    }

    [Fact]
    public async Task Si_falta_aceptar_el_permiso_lo_dice()
    {
        adb.Responder = p => p.Contains("ip route") ? Rutas : p.StartsWith("connect") ? "failed to authenticate to 192.168.1.15:5555" : "";
        var r = await Nueva().Conectar(Cable, null);
        Assert.False(r.Conectado);
        Assert.Contains("Permitir", r.Mensaje);
    }

    [Fact]
    public async Task Al_apagar_cierra_el_puerto_del_celular()
    {
        await Nueva().Apagar(new Dispositivo { Serie = "192.168.1.15:5555", EsWifi = true });
        Assert.Equal(new[] { "-s 192.168.1.15:5555 usb", "disconnect 192.168.1.15:5555" }, adb.Pedidos);
    }
}
