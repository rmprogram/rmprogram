# Vizora

Galería de imágenes creadas con IA. La gente mira, busca, descarga, comparte y guarda; un bot crea las imágenes y cada una sale en la página cuando el dueño la aprueba en el panel.

- Diseño: `docs/superpowers/specs/2026-12-27-galeria-imagenes-ia-design.md`
- Plan: `docs/superpowers/plans/2026-12-27-vizora.md`

## Correr en tu máquina

Necesitas Node 22, pnpm 10 y PostgreSQL 16 con la extensión pgvector.

```bash
pnpm install
pnpm run setup            # crea .env, la base y las tablas
pnpm bot seed-demo        # 240 imágenes de muestra, sin costo
pnpm dev                  # web en http://localhost:5173
```

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm test` | Pruebas de cada parte |
| `pnpm e2e` | Recorridos en celular y computadora |
| `pnpm typecheck` | Revisa los tipos |
| `pnpm build` | Compila la web |

## Servicios reales

Todo se configura con variables de entorno; `.env.example` las explica. Ninguna clave va al repositorio.

- **Base de datos (Supabase).** Usa un proyecto solo para esto. Copia la dirección de "Session pooler" en `DATABASE_URL` y el certificado en `DATABASE_CA_CERT`, y corre `pnpm db:migrate`. Todas las tablas quedan cerradas a la API pública de Supabase: solo entra el servidor.
- **Imágenes (Cloudflare R2).** Crea un bucket privado y un token con permiso de lectura y escritura solo sobre ese bucket, y llena las cuatro variables `R2_`. El servidor entrega las imágenes.
- **Creación de imágenes (OpenAI).** `AI_PROVIDER=openai`, `OPENAI_API_KEY` y las variables `OPENAI_`. Antes de la primera carga, `pnpm bot clear-demo` borra las imágenes de muestra y deja las demás.
- **Servidor.** Con un proxy delante, casi siempre en un servicio de hosting, pon `TRUST_PROXY=true`. Sin eso todas las personas comparten el mismo límite de intentos y los reportes no ocultan nada solos.

## Publicar

El `Dockerfile` junta en un contenedor la web, la API, el bot que recoge las imágenes y la creación diaria (`BOT_DAILY_AT`, 09:00 UTC si está vacía). Al arrancar pone al día la base. Si una parte se cae, el contenedor se detiene para que el hosting lo reinicie. Usa unos 250 MB de memoria.

- Las variables son las de `.env.example`. Los secretos se escriben en el hosting, nunca en el repositorio.
- `PUBLIC_URL` con la dirección pública y `BETTER_AUTH_SECRET` con un texto propio de 32 letras o más. Con una dirección `https://` el servidor no arranca si falta el secreto.
- `TRUST_PROXY=true` si hay un proxy delante, o `first` en Railway.
- El servidor corre en un solo proceso: los topes por conexión viven en su memoria.
- La recuperación de contraseña envía el correo por Brevo: pon `BREVO_API_KEY` y `MAIL_FROM`. Sin ellas, la pantalla avisa que no se puede enviar.
- Durante la prueba, el límite de 5 USD es el total y no se renueva con el mes. Al subirlo desde el panel pasa a ser mensual.

## App de Android

Usa las mismas pantallas de la web, con Capacitor. El proyecto está en `apps/web/android`.

**APK de prueba desde GitHub.** En Actions abre "APK de prueba", toca "Run workflow" y escribe en `api_url` la dirección pública del servidor, con `https://`. Al terminar, baja el artefacto `apk-de-prueba`, pásalo al teléfono e instálalo. Las corridas automáticas al subir cambios usan una dirección de ejemplo y solo sirven para ver que compila.

**Abrir los enlaces en la app.** Copia la huella que muestra el resumen de la corrida en `ANDROID_CERT_SHA256` del servidor. Cada corrida firma con una clave de depuración nueva: la huella cambia y hay que desinstalar el APK anterior antes de instalar otro. Sin la huella, en el teléfono puedes activarlo a mano en los ajustes de la app, en "Abrir de forma predeterminada". Si los enlaces usan otro dominio que el servidor, define la variable `APP_LINK_HOST` del repositorio.

**Cambiar el ícono.** Reemplaza `apps/web/public/logo.svg` y corre `pnpm app:marca`. Con `pnpm app:marca --fondo "#FFFFFF"` cambias el color detrás del logo. El comando actualiza también el nombre de la app, la pantalla de inicio y la imagen de vista previa de la web. Sube los archivos que cambie.

**En tu máquina** hacen falta Node 24, Java 21 y el SDK de Android: `VITE_API_URL=https://... pnpm --filter @vizora/web app:sync` y luego `./gradlew assembleDebug` en `apps/web/android`.

El nombre, el color y el logo se cambian en `packages/shared/src/brand.ts`.
