import { brand } from '@vizora/shared'
import { Link } from 'react-router'
import { CREATIONS_PER_DAY, REPORTS_TO_HIDE } from '../../lib/limits.ts'
import { LegalPage } from './LegalPage.tsx'

/* PENDIENTE DEL DUEÑO: revisar este texto, sobre todo el uso de las imágenes, y agregar un correo de contacto. */
export function TermsPage() {
  return (
    <LegalPage title="Términos de uso" updated="27 de diciembre de 2026">
      <p>Al usar {brand.name} aceptas estas reglas. Si no estás de acuerdo, no lo uses.</p>

      <h2>Las imágenes están creadas con IA</h2>
      <p>
        Ninguna imagen es una foto real. Pueden tener errores, y lo que muestran quizá no exista o no se pueda hacer
        igual. No las uses como prueba de un hecho ni como consejo médico o de seguridad.
      </p>

      <h2>Qué puedes hacer con ellas</h2>
      <p>
        Puedes descargarlas y compartirlas. No garantizamos que sean únicas ni que no se parezcan a obras o marcas de
        otras personas. Si vas a usar una en un negocio, compruébalo antes.
      </p>
      <p>No las presentes como fotos reales para engañar a alguien.</p>

      <h2>Pedir imágenes nuevas</h2>
      <p>
        Con una cuenta puedes pedir hasta {CREATIONS_PER_DAY} veces al día que creemos imágenes de una búsqueda. Lo que
        se crea queda en la galería para todos. No se aceptan pedidos de personas reales, marcas, personajes con dueño,
        contenido sexual ni violencia explícita.
      </p>

      <h2>Tu cuenta</h2>
      <p>
        Debes tener 13 años o más. Cuida tu contraseña, porque lo que se haga con tu cuenta es tu responsabilidad.
        Puedes borrarla cuando quieras desde <Link to="/cuenta">Cuenta</Link>. Está prohibido copiar la galería con
        programas automáticos o intentar saltarse los límites.
      </p>

      <h2>Si ves algo que no debería estar</h2>
      <p>
        Abre la imagen, toca el botón de los tres puntos y elige "Reportar imagen". Con {REPORTS_TO_HIDE} reportes de
        personas distintas, la imagen se oculta hasta que la revisemos.
      </p>

      <h2>Cambios</h2>
      <p>
        El servicio puede cambiar, fallar o dejar de estar disponible. Si cambiamos estas reglas, verás la nueva fecha
        arriba. También puedes leer <Link to="/privacidad">qué datos guardamos</Link>.
      </p>
    </LegalPage>
  )
}
