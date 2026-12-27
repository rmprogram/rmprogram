import { brand } from '@vizora/shared'
import { Link } from 'react-router'
import { LegalPage } from './LegalPage.tsx'

/*
 * PENDIENTE DEL DUEÑO: revisar este texto y agregar un correo de contacto antes de publicar.
 * Describe lo que guarda el código hoy; si eso cambia, hay que cambiarlo aquí también.
 */
export function PrivacyPage() {
  return (
    <LegalPage title="Privacidad" updated="27 de diciembre de 2026">
      <p>
        Aquí explicamos qué guarda {brand.name} cuando lo usas, para qué sirve y cómo borrarlo.
      </p>

      <h2>Qué guardamos si no tienes cuenta</h2>
      <p>
        Tu navegador recibe un identificador al azar, sin tu nombre ni tu correo. Con él guardamos los temas que
        elegiste, tus búsquedas, los reportes que envías y las imágenes que viste, abriste, descargaste o compartiste.
      </p>

      <h2>Qué guardamos si creas una cuenta</h2>
      <ul>
        <li>Tu correo y un nombre que sale de él.</li>
        <li>Tu contraseña, cifrada de forma que nadie puede leerla.</li>
        <li>Tus favoritos y las imágenes que pidas crear.</li>
        <li>Los datos de cada inicio de sesión: dirección IP, navegador y fecha. La sesión vence a los 30 días sin uso.</li>
        <li>Lo que miraste antes de registrarte en ese dispositivo, que pasa a tu cuenta.</li>
      </ul>

      <h2>Para qué lo usamos</h2>
      <p>
        Para ordenar tu inicio según tus gustos y no repetirte imágenes. Las búsquedas también nos dicen qué temas
        faltan en la galería. La dirección IP sirve para frenar intentos repetidos de entrar en cuentas ajenas.
      </p>
      <p>No mostramos anuncios ni usamos herramientas de seguimiento de otras empresas.</p>

      <h2>Qué sale de aquí</h2>
      <p>
        Las imágenes se crean con la tecnología de OpenAI. Lo que escribes en el buscador, o al pedir imágenes, puede
        enviarse a esa empresa para encontrar resultados o crearlas. No le enviamos tu correo ni tu identificador, así
        que evita escribir datos personales ahí.
      </p>

      <h2>Cómo borrar tus datos</h2>
      <p>
        En <Link to="/cuenta">Cuenta</Link>, toca "Borrar cuenta" y confirma con tu contraseña. Se eliminan tu correo,
        tus favoritos, tus temas, tus búsquedas y tu historial. Las imágenes que pediste crear se quedan en la galería,
        sin relación contigo.
      </p>
      <p>
        Si no tienes cuenta, borra los datos de este sitio en tu navegador. Empezarás de cero con otro identificador.
        Lo que ya guardamos con el anterior se queda, sin tu nombre ni tu correo.
      </p>

      <h2>Edad mínima</h2>
      <p>Debes tener 13 años o más para crear una cuenta.</p>
    </LegalPage>
  )
}
