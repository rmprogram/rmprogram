using System;
using System.Threading.Tasks;

namespace CelularEnPc.Nucleo;

public sealed class ResultadoWifi
{
    public bool Conectado;
    public string Direccion = "";
    public string Mensaje = "";
}

/// <summary>Pasa la conexión del cable al WiFi, y la apaga.</summary>
public sealed class ConexionWifi
{
    const int Puerto = 5555;
    const int Intentos = 5;

    readonly IAdb adb;
    readonly Func<int, Task> esperar;

    public ConexionWifi(IAdb adb, Func<int, Task> esperar)
    {
        this.adb = adb;
        this.esperar = esperar;
    }

    public async Task<ResultadoWifi> Conectar(Dispositivo? porCable, string? ultimaDireccion)
    {
        if (porCable == null)
        {
            if (ultimaDireccion != null && Conecto(await adb.Ejecutar("connect", ultimaDireccion)))
                return Exito(ultimaDireccion, "Conectado por WiFi.");

            return Fallo(ultimaDireccion == null
                ? "La primera vez conecta el celular con el cable y vuelve a pulsar este botón."
                : "No encontré el celular en el WiFi. Si lo reiniciaste o cambió de red, conéctalo un momento con el cable y vuelve a pulsar este botón.");
        }

        var ip = SalidaAdb.LeerIpWifi(await adb.Ejecutar("-s", porCable.Serie, "shell", "ip", "route"));
        if (ip == null)
            return Fallo("El celular no está conectado a un WiFi. Conéctalo a la misma red que la PC y prueba otra vez.");

        var direccion = ip + ":" + Puerto;
        await adb.Ejecutar("-s", porCable.Serie, "tcpip", Puerto.ToString());

        var respuesta = "";
        for (int i = 0; i < Intentos; i++)
        {
            await esperar(1000);
            respuesta = await adb.Ejecutar("connect", direccion);
            if (Conecto(respuesta))
                return Exito(direccion, "Conectado por WiFi. Ya puedes desconectar el cable.");
        }

        if (respuesta.Contains("authenticate"))
            return Fallo("Falta el permiso. Desbloquea el celular, toca Permitir y vuelve a pulsar este botón.");

        // No dejar abierto un puerto que no se va a usar.
        await adb.Ejecutar("-s", porCable.Serie, "usb");
        return Fallo("La PC no pudo llegar al celular por la red. Revisa que ambos estén en la misma red WiFi. "
                   + "Las redes públicas o de instituciones suelen bloquearlo; en ese caso usa el cable "
                   + "o conecta la PC al internet compartido del celular.");
    }

    public async Task Apagar(Dispositivo porWifi)
    {
        await adb.Ejecutar("-s", porWifi.Serie, "usb");
        await adb.Ejecutar("disconnect", porWifi.Serie);
    }

    static bool Conecto(string respuesta) => respuesta.Contains("connected to ") && !respuesta.Contains("cannot");

    static ResultadoWifi Exito(string direccion, string mensaje) =>
        new() { Conectado = true, Direccion = direccion, Mensaje = mensaje };

    static ResultadoWifi Fallo(string mensaje) => new() { Mensaje = mensaje };
}
