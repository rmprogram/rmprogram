# Guía de contenido del bot

Qué crea el bot y por qué. Los temas están en `packages/ai/src/guide.ts`. Última revisión: 27 de diciembre de 2026.

## Cómo elige

- 60 % de lo que crea sale de lo que la gente busca en la página y no encuentra, o de temas que ya vio completos.
- El resto se reparte entre categorías. Ahí, cerca de una de cada cinco ideas viene de una tendencia y las demás de temas que se buscan todo el año.
- Un tema no vuelve a salir hasta que se usen todos los de su categoría, y cada idea recibe una luz y una paleta distintas. Se agregó el 27 de diciembre de 2026: en las primeras 240 imágenes casi todo salió en madera, beige y luz de ventana, y se repitieron la moto azul y el girasol tejido.
- Una idea que se parece demasiado a otra de la galería se descarta antes de pagar la imagen.
- Solo Diseño gráfico y Negocios y locales pueden llevar palabras escritas en la imagen.
- Marcas, autos y motos con insignias, camisetas de equipos, portadas de libros y personajes conocidos se quedan fuera, aunque se busquen mucho. Se hacen versiones inventadas.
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
