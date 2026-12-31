import { brand } from '@vizora/shared'
import { Link } from 'react-router'
import { adClient } from '../../lib/ads.ts'
import { LegalPage } from './LegalPage.tsx'

/*
 * PENDIENTE DEL DUEÑO: revisar este texto y agregar un correo de contacto antes de publicar.
 * Describe lo que guarda el código hoy; si eso cambia, hay que cambiarlo aquí también.
 */
export function PrivacyPage() {
  return (
    <LegalPage title="Privacidad" updated="31 de diciembre de 2026">
      <p>
        Aquí explicamos qué guarda {brand.name} cuando lo usas, para qué sirve y cómo borrarlo.
      </p>

      <h2>Qué guardamos si no tienes cuenta</h2>
      <p>
        Tu navegador recibe un identificador al azar, sin tu nombre ni tu correo. Con él guardamos cuándo entras y si usas
        la web o la app, los temas que elegiste, tus búsquedas, los reportes que envías y las imágenes que viste, abriste,
        descargaste o compartiste.
      </p>

      <h2>Qué guardamos si creas una cuenta</h2>
      <ul>
        <li>Tu correo y un nombre que sale de él.</li>
        <li>Tu contraseña, cifrada de forma que nadie puede leerla.</li>
        <li>Tus favoritos.</li>
        <li>Los datos de cada inicio de sesión: dirección IP, navegador y fecha. La sesión vence a los 30 días sin uso.</li>
        <li>Lo que miraste antes de registrarte en ese dispositivo, que pasa a tu cuenta.</li>
      </ul>

      <h2>Para qué lo usamos</h2>
      <p>
        Para ordenar tu inicio según tus gustos y no repetirte imágenes. Las búsquedas también nos dicen qué temas
        faltan en la galería, y con las entradas contamos cuánta gente nos visita. La dirección IP sirve para frenar intentos repetidos de entrar en cuentas ajenas.
      </p>
      {adClient ? <Ads /> : <p>No mostramos anuncios ni usamos herramientas de seguimiento de otras empresas.</p>}

      <h2>Qué sale de aquí</h2>
      <p>
        Las imágenes se crean con la tecnología de OpenAI. Lo que escribes en el buscador puede enviarse a esa empresa
        para encontrar resultados y para crear imágenes de los temas que faltan. No le enviamos tu correo ni tu
        identificador, pero evita escribir datos personales ahí.
      </p>

      <h2>Cómo borrar tus datos</h2>
      <p>
        En <Link to="/cuenta">Cuenta</Link>, toca "Borrar cuenta" y confirma con tu contraseña. Se eliminan tu correo,
        tus favoritos, tus temas, tus búsquedas y tu historial.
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

/** Lo que Google exige explicar a los sitios que muestran sus anuncios. */
function Ads() {
  return (
    <>
      <h2>Anuncios</h2>
      <p>
        {brand.name} puede mostrar anuncios de Google. Google y otras empresas usan cookies para elegirlos según tus visitas
        anteriores a este sitio y a otros. Pueden saber qué página estás viendo y, en los resultados del buscador, lo que
        buscaste. No les damos tu correo ni tus favoritos.
      </p>
      <p>
        Puedes desactivar los anuncios personalizados en la{' '}
        <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">configuración de anuncios de Google</a>, y los de
        otras empresas en <a href="https://www.aboutads.info" target="_blank" rel="noreferrer">aboutads.info</a>. Google explica{' '}
        <a href="https://policies.google.com/technologies/partner-sites?hl=es" target="_blank" rel="noreferrer">cómo usa los datos</a>{' '}
        de los sitios que muestran sus anuncios.
      </p>
    </>
  )
}
