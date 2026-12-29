# Vizora: diseño completo

> **Cambios del 29 de diciembre de 2026, pedidos por el dueño.** Mandan sobre lo que diga el resto del documento.
> - La gente ya no puede pedir ni generar imágenes. El bot sigue usando las búsquedas para saber qué falta.
> - Lo que crea el bot queda "Por revisar" en el panel y nadie más lo ve hasta que el dueño lo publica.

Estado: aprobado el 27 de diciembre de 2026. Nombre elegido: Vizora. El logo lo crea el dueño con GPT; mientras tanto se usa uno provisional.

El nombre, el color y el logo viven en un solo archivo, para poder cambiarlos sin tocar el resto.

Lo marcado con **(propuesta)** no fue pedido de forma expresa. Es una decisión sugerida que se puede cambiar.

## 1. Qué es

Una web y una app que se ven y se usan como Pinterest, pero donde nadie sube fotos. Todas las imágenes las crea un bot con la API de GPT, sobre cualquier tema o categoría. La gente entra, mira, busca, descarga en buena calidad, comparte y guarda sus favoritas en su cuenta. El inicio se adapta a lo que cada persona busca y abre, y al volver o recargar muestra imágenes nuevas.

### Qué incluye la primera versión

1. Inicio personalizado con scroll sin fin.
2. Buscador y categorías.
3. Página de cada imagen, con parecidas debajo.
4. Descargar y compartir.
5. Registro, inicio de sesión y página de Favoritos.
6. Bot que crea las imágenes, con límite de gasto.
7. Panel para el dueño: gasto, imágenes, categorías y reportes **(propuesta)**.
8. Web y app de Android. La de iPhone sale del mismo código, en una etapa posterior.

### Qué queda fuera de la primera versión

Que los usuarios suban fotos, comentarios, seguidores, mensajes, carpetas dentro de Favoritos, anuncios y pagos. Las carpetas serían el añadido más natural después.

### Qué lo haría un fracaso aunque funcione

- Que el inicio repita siempre lo mismo.
- Que el gasto en la API se dispare sin aviso.
- Que las imágenes se vean borrosas al descargarlas.
- Que parezca una copia de la marca Pinterest y las tiendas la rechacen.

## 2. Pantallas

Inicio en el celular:

```
┌──────────────────────────┐
│ 🔍 Buscar ideas          │
│ [Para ti][Uñas][Autos][+]│
│ ┌────────┐ ┌────────┐    │
│ │        │ │ imagen │    │
│ │ imagen │ └────────┘    │
│ │        │ ┌────────┐    │
│ └────────┘ │        │    │
│ ┌────────┐ │ imagen │    │
│ │ imagen │ │        │    │
│ └────────┘ └────────┘    │
├──────────────────────────┤
│ Inicio  Buscar  Favoritos│
└──────────────────────────┘
```

En computadora son las mismas tarjetas, entre 4 y 7 columnas según el ancho, con el buscador fijo arriba.

Imagen abierta:

```
┌──────────────────────────┐
│ ←                      ⋯ │
│ ┌──────────────────────┐ │
│ │        imagen        │ │
│ └──────────────────────┘ │
│ Título                   │
│ [Guardar][Descargar][↗]  │
│ #etiqueta  #etiqueta     │
│ Parecidas                │
│ ┌────────┐ ┌────────┐    │
└──────────────────────────┘
```

| Pantalla | Qué se hace ahí |
|---|---|
| Bienvenida | Elegir 3 o más temas. Se puede saltar. Solo sale la primera vez. |
| Inicio | Ver imágenes propias de tus gustos. Deslizar hacia abajo desde arriba, o recargar, trae otras. |
| Buscar | Escribir o tocar una categoría. Mientras escribes salen sugerencias. |
| Imagen | Guardar, descargar, compartir, reportar y ver parecidas. |
| Favoritos | Dos pestañas: Imágenes, de la más reciente a la más antigua, y Tableros, que junta solo lo guardado por tema. Tiene buscador propio. |
| Cuenta | Cambiar temas, cerrar sesión, borrar la cuenta. |
| Panel del dueño | Gasto del día y del mes, últimas imágenes, reportes, ocultar imágenes, activar o apagar categorías, pausar el bot. |

El aspecto sigue las capturas que mandó el dueño el 27 de diciembre de 2026: blanco, negro y gris, con la imagen como protagonista, y modo oscuro.

- El azul del logo (`#0059E3`) se usa poco: el logo, Guardar y el botón principal de cada pantalla.
- Computadora: barra angosta a la izquierda con el logo y los íconos, buscador a todo lo ancho y pestañas de texto con línea negra.
- Celular: el logo junto a las pestañas, barra de abajo con íconos y buscador en su propia pantalla.
- Debajo de cada imagen van su título y tres puntos para guardar, descargar, compartir o reportar. Con ratón, Guardar aparece sobre la imagen.
- Los íconos son de línea gruesa y se rellenan al estar activos. Salen de Phosphor (licencia MIT), no de Pinterest, y se cambian en `apps/web/src/components/icons.ts`.

## 3. Cuentas y favoritos

- Mirar, buscar, descargar y compartir no pide cuenta **(propuesta)**. Así alguien que llega por un enlace compartido ve la imagen al instante.
- Tocar "Guardar" sin cuenta abre el registro. Al terminar, la imagen queda guardada sin tener que volver a tocarla.
- El registro es con correo y contraseña. Entrar con Google se añade cuando existan las credenciales de Google **(propuesta)**.
- Lo que una persona miró antes de registrarse pasa a su cuenta, para no perder sus gustos.
- Hay recuperación de contraseña por correo y opción de borrar la cuenta con todos sus datos.
- Los favoritos se ven igual en la web y en la app.

## 4. Cómo se adapta el inicio

Cada acción suma puntos a los temas de esa imagen:

| Acción | Puntos |
|---|---|
| Guardar | 5 |
| Descargar o compartir | 4 |
| Buscar un tema | 3 |
| Abrir una imagen | 1 |

Los puntos pierden la mitad de su valor cada 14 días, para que el inicio siga los gustos actuales.

De cada 20 imágenes del inicio, 14 son de los gustos de la persona, 3 son populares y 3 son de temas distintos, para descubrir cosas y que no se vuelva repetitivo. No salen más de 3 seguidas de la misma categoría.

Una imagen ya vista no vuelve a salir mientras queden nuevas. Cuando se acaban, vuelven primero las que vio hace más tiempo. Con una galería de 1.000 imágenes, alguien que recarga mucho llegará a ese punto; la solución es crear más imágenes de sus temas, y por eso el bot mira qué temas se están agotando (sección 6).

Sin historial ni temas elegidos, el inicio muestra las populares y las recientes de todas las categorías.

## 5. Buscador

Busca por palabras y también por significado: "cuarto pequeño acogedor" encuentra "dormitorio cálido minimalista" aunque no compartan palabras. Tolera tildes y mayúsculas.

Si hay menos de 12 resultados buenos, aparece el botón "Crear imágenes de esto". El bot crea 2 en ese momento y las suma a la galería para todos. Reglas **(propuesta)**:

- Pide cuenta, y cada persona puede hacerlo 3 veces al día.
- Se detiene si se alcanzó el límite de gasto del día, y lo dice con un mensaje claro.
- Una búsqueda indebida no crea nada.

## 6. El bot

Trabaja una vez al día, en este orden:

1. **Elige temas.** El 60 % sale de lo que la gente busca y de los temas que se están agotando. El 40 % reparte entre todas las categorías. De cada persona cuentan 3 búsquedas como máximo, y algo que no se parece a nada de la galería necesita que lo pidan dos.
2. **Escribe la idea.** Un modelo de texto de GPT redacta la descripción para crear la imagen, el título, las etiquetas y el texto alternativo, variando estilo, luz, encuadre y forma. Si se parece demasiado a una imagen existente, la descarta y escribe otra.
3. **Revisa la idea.** Pasa el filtro de contenido. No se crean personas reales, marcas, personajes con dueño, contenido sexual, violencia explícita ni menores en situaciones delicadas.
4. **Crea la imagen** por el modo en lote de OpenAI, que cuesta la mitad y entrega en hasta 24 horas.
5. **Revisa el resultado** con el mismo filtro.
6. **Guarda** el original para descargar y copias livianas en tres tamaños para que el inicio cargue rápido.
7. **Anota el costo** real de cada imagen.

Si una imagen falla se reintenta hasta 3 veces. Si se alcanza el límite del día o del mes, el bot para y el panel lo muestra. Formas: vertical (la mayoría), cuadrada y horizontal, para que las columnas se vean variadas.

Categorías de arranque **(propuesta)**: decoración del hogar, moda, uñas, peinados, maquillaje, tatuajes, comida, postres, fondos de pantalla, paisajes, animales, ilustración, arte, arquitectura, jardines, fiestas, bodas, manualidades, autos, fantasía, bebidas, flores y ramos, diseño gráfico, negocios y locales, y motos. Son 25 y se cambian desde el panel.

## 7. Costo

Datos de OpenAI consultados por buscador el 27 de diciembre de 2026. Su página no se pudo abrir directamente desde el entorno de trabajo, así que se confirman en la prueba de 5 USD.

- GPT-Image-2.6 cobra 30 USD por millón de tokens de imagen, y 15 USD en lote.
- El ejemplo de su guía es una imagen de 824 tokens: 0,0247 USD al momento, o 0,0124 USD en lote. La guía no dejó ver a qué tamaño y calidad corresponde. En calidad alta puede costar varias veces más.

Con ese ejemplo como base:

| Concepto | Cantidad | Costo aproximado |
|---|---|---|
| Galería inicial (una sola vez) | 1.000 imágenes en lote | 12,40 USD |
| Bot diario | 40 imágenes en lote | 0,50 USD al día |
| Creadas por búsqueda | 6 imágenes al momento | 0,15 USD al día |
| Total mensual | unas 1.380 imágenes | unos 20 USD |

Límites: se empieza con una prueba de 5 USD en total. De ahí, hasta 2 USD son para comparar modelos y tamaños, y el resto alcanza para unas 240 imágenes, repartidas en 10 categorías para que cada una se vea con contenido. Cuando el dueño dé la prueba por buena, el límite sube a 20 USD al mes y 0,65 USD al día. Se cambian en el panel. Los textos que escribe GPT para cada imagen se cobran aparte, son una parte pequeña y cuentan dentro del límite.

Para que nadie acapare el gasto, los pedidos del buscador tienen tope por cuenta (3 al día) y por conexión (6 al día). El segundo hace falta mientras no se confirme el correo al registrarse.

Comparación con la API real, el 27 de diciembre de 2026 (8 imágenes, unos 0,30 USD en total). `flare` y `sunburst` costaron casi lo mismo y `flare` fue más rápido.

| Calidad y tamaño | Al momento | En lote (la mitad) |
|---|---|---|
| Baja, 1024 × 1536 | 0,0205 USD | 0,010 USD |
| Media, 1024 × 1536 | 0,0345 USD | 0,017 USD |
| Alta, 1024 × 1536 | 0,0412 USD | 0,021 USD |
| Media, 1536 × 2304 | 0,0533 USD | 0,027 USD |

Estos precios reemplazan los de la tabla de arriba, que venían de un ejemplo. Falta que el dueño elija la calidad.

Otros costos: dominio, correo para recuperar contraseñas y alojamiento, que al inicio pueden ir en planes gratuitos o baratos. Google Play cobra una inscripción única (25 USD según una fuente no oficial). Apple cobra una cuota anual que falta confirmar.

## 8. Descargar y compartir

- Se descarga el original, en el mayor tamaño creado, con un nombre de archivo legible.
- En la app se guarda en la galería del teléfono.
- Compartir abre el menú del teléfono (WhatsApp, Instagram y demás). En computadora ofrece copiar enlace, WhatsApp, Facebook y X.
- El enlace muestra la vista previa de la imagen en el chat y abre su página sin pedir cuenta.
- En la web y en la app se indica que las imágenes están creadas con IA.

## 9. Formas de construirlo

| Opción | A favor | En contra |
|---|---|---|
| **A. Una sola base web que también se empaqueta como app (elegida)** | Las pantallas se hacen una vez. Todo cambio llega igual a web y app. Los enlaces compartidos y Google funcionan bien. | Se siente un poco menos nativa. Apple rechaza apps que son solo una web envuelta, así que debe usar funciones del teléfono (galería, menú de compartir). |
| B. Web y app separadas | Cada una queda al máximo en su medio. | Casi el doble de trabajo y de errores, y cada cambio se hace dos veces. |
| C. App primero (React Native) y web generada desde ella | App muy fluida. | La web queda más débil para Google y para enlaces compartidos, que son la vía por la que llegaría gente nueva. |

Se elige A porque compartir enlaces es una función central y porque mantener una sola versión de las pantallas es más barato.

## 10. Parte técnica

Decisiones del constructor, abiertas a corrección.

Un solo repositorio en TypeScript:

| Parte | Tecnología | Responsabilidad |
|---|---|---|
| `apps/web` | React, Vite, Capacitor | Pantallas de web y app |
| `apps/api` | Node, Hono | Datos, cuentas, inicio, buscador, vista previa de enlaces |
| `apps/bot` | Node | Tareas programadas y creación por búsqueda |
| `packages/shared` | TypeScript, Zod | Tipos y contratos comunes |
| `packages/db` | PostgreSQL, pgvector, Drizzle | Tablas y migraciones |

- Cuentas con Better Auth sobre la misma base de datos.
- Imágenes en almacenamiento compatible con S3 (Cloudflare R2 en producción, carpeta local en desarrollo).
- Copias livianas en WebP con `sharp`, en anchos de 320, 640 y 1080.
- Significado de imágenes y búsquedas con embeddings de texto de OpenAI, guardados en pgvector.
- El generador es una interfaz con dos versiones: OpenAI y una de mentira que dibuja imágenes de muestra. Con la segunda se desarrolla y se prueba sin gastar.
- El servidor inserta título, descripción e imagen en el HTML de `/i/:id` para las vistas previas, y publica un `sitemap.xml`.
- La clave de OpenAI vive solo en el servidor y el bot. Nunca llega a la web, a la app ni al repositorio.

Tablas principales: `users`, `sessions`, `categories`, `images`, `image_files`, `favorites`, `events` (acciones con puntos), `impressions` (vistas), `searches`, `generation_jobs`, `spend`, `reports`.

Los visitantes sin cuenta llevan un identificador anónimo. Al registrarse, sus `events` e `impressions` se reasignan a la cuenta.

El límite de gasto se comprueba reservando el costo estimado en `spend` dentro de una transacción antes de llamar a la API, y se corrige con el costo real después. Así dos tareas a la vez no lo superan.

### Cuando algo falla

- Sin conexión: se mantiene lo cargado y aparece "Reintentar".
- Una imagen que no carga muestra su color de fondo y no rompe las columnas.
- Si OpenAI no responde, el inicio y el buscador siguen funcionando con la galería existente.
- Una imagen reportada 3 veces se oculta hasta que el dueño la revise.

### Pruebas

Pruebas automáticas de cada pieza, de la API contra una base PostgreSQL real, y de los recorridos completos en tamaño celular y computadora: entrar, elegir temas, buscar, abrir, registrarse, guardar, descargar, compartir y recargar viendo imágenes nuevas. También una prueba de que el bot se detiene al llegar al límite. Ninguna prueba gasta dinero en OpenAI.

## 11. Agentes

Primero se construye la base común (tablas, contratos y generador de mentira), porque todos dependen de ella. Después trabajan por áreas:

| Agente | Encargado de |
|---|---|
| Pantallas | Inicio, imagen abierta, bienvenida, modo oscuro, columnas |
| Bot | Temas, ideas, creación con GPT, filtro, límite de gasto |
| Inicio personalizado | Puntos por acción, mezcla, no repetir vistas |
| Buscador | Búsqueda, categorías, sugerencias, parecidas |
| Cuentas y favoritos | Registro, sesión, Favoritos, borrar cuenta |
| Descargas y app | Descargar, compartir, empaquetado para Android |
| Panel | Gasto, reportes, categorías, pausar el bot |
| Revisión | Prueba el trabajo de los demás y devuelve lo que falla |

## 12. Etapas

1. **Base.** Estructura, tablas y generador de mentira.
2. **Web completa con imágenes de muestra.** Ya se puede usar y opinar.
3. **Bot real.** Prueba de 5 USD: comparación de costos y unas 240 imágenes. Si convence, se carga la galería inicial y empieza el trabajo diario.
4. **App de Android.** Instalable en un teléfono para probarla.
5. **Publicación.** Dominio, alojamiento y Google Play. Una cuenta personal nueva de Google Play exige antes una prueba cerrada con 12 personas durante 14 días seguidos.
6. **iPhone.** Requiere cuenta de Apple y compilar en Mac.

Para publicar en tiendas hacen falta política de privacidad, términos de uso, borrado de cuenta y botón de reportar. Las reglas vigentes de cada tienda se confirman en la etapa 5.

## 13. Qué falta del dueño

- Crear el logo y pasarlo en PNG.
- Una clave de la API de OpenAI con saldo. OpenAI puede pedir verificar la organización antes de usar sus modelos de imagen. Hace falta para la etapa 3; las pantallas avanzan sin ella.
- Más adelante, cuentas de dominio, alojamiento y Google Play.
