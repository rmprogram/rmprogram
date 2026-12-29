# Guía de contenido del bot

Qué crea el bot y por qué. Los temas están en `packages/ai/src/guide.ts`. Última revisión: 27 de diciembre de 2026.

## Cómo elige

- 60 % de lo que crea sale de lo que la gente busca en la página y no encuentra, o de temas que ya vio completos.
- Del resto, la mitad va a las categorías que más se guardan, descargan y comparten, y la otra mitad a las que tienen menos imágenes.
- Dentro de cada categoría, una idea sale de la guía y la siguiente la inventa el bot a partir de dos palabras al azar. Cada tema de la guía se usa una sola vez; cuando se acaban, inventa todas.
- Antes de escribir lee los títulos que más gustan de esa categoría, para seguir el gusto de la gente con motivos nuevos, y los últimos 200, para no repetirlos.
- Una idea que se parece más de 0,80 a otra de la galería se descarta antes de pagar la imagen. Si alguien pidió ese tema en el buscador, el límite es 0,87. Se midió el 29 de diciembre de 2026 con las primeras 250 imágenes, donde 95 pares pasaban de 0,80.
- Cada idea recibe una luz y una paleta distintas.
- En moda, bebidas, negocios, diseño, motos, autos, joyería, zapatos y ejercicio, una de cada dos ideas lleva una marca inventada. `packages/ai/src/brands.ts` descarta cualquier idea que nombre una marca real.
- Solo Diseño gráfico, Frases y Negocios y locales pueden llevar frases escritas en la imagen.
- Marcas reales, camisetas de equipos, portadas de libros y personajes conocidos se quedan fuera, aunque se busquen mucho. Se hacen versiones inventadas.
- No se copian ni se descargan imágenes de otras páginas. Solo se usan datos publicados sobre qué busca la gente.

## De dónde sale cada cosa

| Qué | Fuente | Confianza |
|---|---|---|
| Categorías más buscadas: uñas, peinados, fondos, moda, cenas, decoración, manualidades | [Pinsearch](https://pinsearch.co/most-searched-pinterest-keywords/), [PinTrends](https://pintrends.pro/blog/most-searched-keywords-on-pinterest/) | Media: estimaciones de terceros, Pinterest no publica volúmenes |
| Tendencias de 2027 | [Pinterest Predicts 2027](https://newsroom.pinterest.com/news/pinterest-predicts-2027/) | Alta: informe oficial, leído por extractos del buscador |
| Vertical 2:3, buena luz, natural antes que producido | [Buenas prácticas](https://business.pinterest.com/creative-best-practices), [Fundamentos](https://create.pinterest.com/fundamentals/) | Alta |
| Qué hace que una imagen se rechace por parecer de IA: demasiado pulida y sin vida | [404 Media](https://www.404media.co/pinterest-is-drowning-in-a-sea-of-ai-slop-and-auto-moderation/), [Futurism](https://futurism.com/pinterest-ai-slop) | Media: opiniones de usuarios |
| Bebidas, flores y ramos, negocios, diseño gráfico, motos, y ajustes en uñas, moda, comida y manualidades | Referencias elegidas por el dueño, miradas para sacar temas y estilo | Alta para el gusto del dueño; falta ver si coincide con el de la gente |

Los temas concretos de cada categoría y la forma de fotografiarlos son propuesta nuestra a partir de esos datos.
No se encontraron datos por país de América Latina para uñas, peinados, recetas o manualidades.

## Cuándo revisarla

- `tendencias`: con cada informe nuevo o cada tres meses.
- `foto`: revisada con las 240 imágenes de la prueba. Otra vez cuando haya unas 1.000.
