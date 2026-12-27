import { expect, test } from '@playwright/test'
import {
  abrir, buscador, CLAVE, conCuenta, conImagenes, correoNuevo, escuchar, guardar, idsVisibles, opciones, sinDesborde, tarjetas, temaNuevo, verGuardada } from './apoyo/acciones.ts'
import { REAL } from './apoyo/simulador.ts'

const esCelular = (nombre: string) => nombre === 'celular'

test.describe('bienvenida', () => {
  test('pide tres temas, arma el inicio y no vuelve a salir', async ({ page }) => {
    await abrir(page, '/', { bienvenida: true })
    const ventana = page.getByRole('dialog', { name: '¿Qué te gusta ver?' })
    await expect(ventana).toBeVisible()
    await expect(ventana.getByRole('button', { name: 'Elige 3 temas' })).toBeDisabled()
    for (const tema of ['Uñas', 'Autos', 'Bodas']) await ventana.getByRole('checkbox', { name: tema }).check({ force: true })
    await ventana.getByRole('button', { name: 'Ver mi inicio' }).click()
    await expect(ventana).toBeHidden()
    await conImagenes(page, 10)

    // Los temas elegidos van primero en la fila.
    const fila = page.getByRole('navigation', { name: 'Categorías' }).getByRole('link')
    await expect(fila.nth(0)).toHaveText('Para ti')
    await expect(fila.nth(1)).toHaveText('Uñas')
    await expect(fila.nth(3)).toHaveText('Bodas')

    await page.reload()
    await conImagenes(page, 10)
    await expect(ventana).toBeHidden()
  })

  test('se puede saltar', async ({ page }) => {
    await abrir(page, '/', { bienvenida: true })
    await page.getByRole('button', { name: 'Saltar' }).click()
    await conImagenes(page, 10)
  })

  test('quien llega por un enlace compartido ve la imagen, no la bienvenida', async ({ page }) => {
    const { items: [imagen] } = await (await page.request.post('/api/feed', { data: { limit: 1 } })).json()
    await abrir(page, `/i/${imagen.id}`, { bienvenida: true })
    await expect(page.getByRole('heading', { level: 1, name: imagen.title })).toBeVisible()
    await expect(page.getByRole('dialog')).toBeHidden()
    // Sin página anterior, Volver lleva al inicio.
    await page.getByRole('button', { name: 'Volver' }).click()
    await expect(page).toHaveURL('/')
  })
})

test.describe('inicio', () => {
  test('arma columnas sin huecos ni saltos al cargar más', async ({ page }, info) => {
    await abrir(page)
    await conImagenes(page, 20)
    await sinDesborde(page)
    const medir = () => tarjetas(page).evaluateAll((lista) => lista.map((li) => {
      const { x, y, width, height } = li.getBoundingClientRect()
      return { x: Math.round(x), y: Math.round(y + scrollY), width: Math.round(width), height: Math.round(height) }
    }))
    const antes = await medir()
    const columnas = new Set(antes.map((c) => c.x)).size
    if (esCelular(info.project.name)) expect(columnas).toBe(2)
    else expect(columnas).toBeGreaterThanOrEqual(4)
    // Ninguna tarjeta pisa a otra.
    for (const [i, a] of antes.entries()) {
      for (const b of antes.slice(i + 1)) {
        const cruza = a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
        expect(cruza).toBe(false)
      }
    }

    const total = antes.length
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await conImagenes(page, total + 10)
    expect((await medir()).slice(0, total)).toEqual(antes)
    const ids = await idsVisibles(page)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('al abrir una imagen y volver conserva las mismas imágenes, la posición y el foco', async ({ page }) => {
    await abrir(page)
    await conImagenes(page, 20)
    await page.evaluate(() => scrollTo(0, 1400))
    await conImagenes(page, 40)
    const ids = await idsVisibles(page)
    const posicion = await page.evaluate(() => scrollY)
    const elegida = await tarjetas(page).evaluateAll((lista) => (lista.find((li) => {
      const { top, bottom } = li.getBoundingClientRect()
      return top > 150 && bottom < innerHeight - 100
    }) as HTMLElement).dataset.image!)

    await page.locator(`main [data-image="${elegida}"] a`).click()
    await expect(page).toHaveURL(`/i/${elegida}`)
    await expect(page.getByRole('heading', { name: 'Parecidas' })).toBeVisible()
    expect(await page.evaluate(() => scrollY)).toBe(0)

    await page.getByRole('button', { name: 'Volver' }).click()
    await expect(page).toHaveURL('/')
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(posicion)
    expect((await idsVisibles(page)).slice(0, ids.length)).toEqual(ids)
    await expect(page.locator(`main [data-image="${elegida}"] a`)).toBeFocused()
  })

  test('renovar trae imágenes distintas', async ({ page }) => {
    await abrir(page)
    await conImagenes(page, 20)
    const antes = await idsVisibles(page)
    await page.getByRole('button', { name: 'Renovar imágenes' }).click()
    await expect.poll(async () => (await idsVisibles(page)).some((id) => antes.includes(id))).toBe(false)
    await conImagenes(page, 10)
  })

  test('recargar trae imágenes distintas', async ({ page }) => {
    test.skip(!REAL, 'Depende de que /impressions guarde lo visto, y aquí está simulada.')
    await abrir(page)
    await conImagenes(page, 20)
    const antes = (await idsVisibles(page)).slice(0, 4)
    await page.waitForTimeout(1500)
    await page.reload()
    await conImagenes(page, 10)
    const despues = (await idsVisibles(page)).slice(0, 20)
    expect(despues.some((id) => antes.includes(id))).toBe(false)
  })

  test('deslizar hacia abajo desde arriba también renueva', async ({ page, context }, info) => {
    test.skip(!esCelular(info.project.name), 'Es un gesto del celular.')
    await abrir(page)
    await conImagenes(page, 20)
    const antes = await idsVisibles(page)
    const dedo = await context.newCDPSession(page)
    const tocar = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
      dedo.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] })
    await tocar('touchStart', 300)
    for (let y = 320; y <= 520; y += 20) await tocar('touchMove', y)
    await tocar('touchEnd')
    await expect.poll(async () => (await idsVisibles(page)).some((id) => antes.includes(id))).toBe(false)
  })

  test('al terminar la galería lo dice y deja volver a empezar', async ({ page }) => {
    let paginas = 0
    await page.route('**/api/feed', async (route) => {
      if (++paginas > 1) return route.fulfill({ json: { items: [], repeated: true } })
      const respuesta = await route.fetch()
      const datos = await respuesta.json()
      return route.fulfill({ json: { ...datos, items: datos.items.slice(0, 6) } })
    })
    await abrir(page)
    await expect(page.getByText('Ya viste todo lo nuevo por ahora.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Volver a empezar' })).toBeVisible()
    expect(paginas).toBe(2)
  })

  test('cuenta las vistas agrupadas y no crea varios visitantes', async ({ page }) => {
    const vistas = escuchar(page, 'POST', /\/impressions$/)
    const visitantes = new Set<string | undefined>()
    let antesDeMe = 0
    let yo = false
    page.on('response', (r) => { if (r.url().endsWith('/api/me')) yo = true })
    page.on('request', (r) => {
      if (!r.url().includes('/api/') || r.url().endsWith('/api/me')) return
      if (!yo) antesDeMe++
      visitantes.add(r.headers()['x-viewer-id'])
    })
    await abrir(page)
    await conImagenes(page, 20)
    await expect.poll(() => vistas.cuerpos.length, { timeout: 10_000 }).toBeGreaterThan(0)
    const [{ imageIds }] = vistas.cuerpos as [{ imageIds: string[] }]
    expect(imageIds.length).toBeGreaterThan(3)
    expect(antesDeMe).toBe(0)
    expect(visitantes.size).toBe(1)
    expect([...visitantes][0]).toMatch(/^[0-9a-f-]{36}$/)
  })
})

test('la navegación marca dónde estás', async ({ page }) => {
  await abrir(page)
  const barra = page.getByRole('navigation', { name: 'Principal' }).filter({ visible: true })
  await expect(barra.getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page')
  await barra.getByRole('link', { name: /^(Buscar|Categorías)$/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Categorías' })).toBeVisible()
  await barra.getByRole('link', { name: 'Favoritos' }).click()
  await expect(barra.getByRole('link', { name: 'Favoritos' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { level: 1, name: 'Favoritos' })).toBeVisible()
})

test.describe('buscar', () => {
  test('sugiere mientras escribes y muestra resultados', async ({ page }) => {
    await abrir(page)
    await conImagenes(page)
    const campo = await buscador(page)
    await campo.pressSequentially('coci', { delay: 40 })
    const sugerencias = page.getByRole('listbox', { name: 'Sugerencias' }).filter({ visible: true }).getByRole('option')
    await expect(sugerencias.first()).toBeVisible()
    await campo.press('ArrowDown')
    await expect(sugerencias.first()).toHaveAttribute('aria-selected', 'true')
    const elegida = await sugerencias.first().innerText()
    await campo.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/buscar\\?q=${encodeURIComponent(elegida).replaceAll('%20', '(%20|\\+)')}`))
    await expect(page.getByRole('heading', { level: 1 })).toContainText(elegida)
    await conImagenes(page)
    await sinDesborde(page)
  })

  test('una búsqueda rara no rompe nada', async ({ page }) => {
    for (const q of ['%_\'"', '🌸🌸', 'x'.repeat(500)]) {
      await abrir(page, `/buscar?q=${encodeURIComponent(q)}`)
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Resultados para')
      await expect(page.getByRole('heading', { level: 2 }).or(tarjetas(page)).first()).toBeVisible()
      await expect(page.getByText('No pudimos cargar esto')).toBeHidden()
      await sinDesborde(page)
    }
  })

  test('las categorías tienen portada y llevan a sus imágenes', async ({ page }) => {
    await abrir(page, '/buscar')
    await expect(page.getByRole('heading', { level: 1, name: 'Categorías' })).toBeVisible()
    const comida = page.getByRole('main').getByRole('link', { name: 'Comida' })
    await expect(comida.locator('img')).toBeVisible()
    await comida.click()
    await expect(page).toHaveURL('/buscar?categoria=comida')
    await expect(page).toHaveTitle(/^Comida \|/)
    await conImagenes(page, 5)
    await expect(page.getByRole('link', { name: 'Comida' }).and(page.locator('[aria-current=page]'))).toBeVisible()
  })

  test('crear imágenes muestra el avance y luego las imágenes', async ({ page }) => {
    test.setTimeout(150_000)
    await conCuenta(page)
    await abrir(page, `/buscar?q=${await temaNuevo(page)}`)
    await page.getByRole('button', { name: 'Crear imágenes de esto' }).click()
    await expect(page.getByText(/Tu pedido está en la fila|Creando 2 imágenes/)).toBeVisible()
    await expect(page.getByRole('list', { name: 'Recién creadas' }).getByRole('listitem')).toHaveCount(2, { timeout: 90_000 })
  })

  test('pedir imágenes sin cuenta abre el registro', async ({ page }) => {
    await abrir(page, `/buscar?q=${await temaNuevo(page)}`)
    await page.getByRole('button', { name: 'Crear imágenes de esto' }).click()
    await expect(page.getByRole('dialog', { name: 'Crea tu cuenta para pedir imágenes' })).toBeVisible()
  })
})

test.describe('imagen', () => {
  test('muestra acciones, temas y parecidas, y cuenta que se abrió', async ({ page }) => {
    const eventos = escuchar(page, 'POST', /\/events$/)
    await abrir(page)
    await conImagenes(page)
    const [id] = await idsVisibles(page)
    await tarjetas(page).first().getByRole('link').click()
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Descargar' }).or(page.getByRole('button', { name: 'Descargar' }))).toBeVisible()
    await expect(page.getByRole('button', { name: 'Compartir' })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Temas' }).getByRole('link').first()).toBeVisible()
    await expect(page.getByRole('list', { name: 'Parecidas' }).getByRole('listitem').first()).toBeVisible()
    expect((await idsVisibles(page))).not.toContain(id)
    // El título recibe el foco para que un lector de pantalla sepa dónde está.
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await expect(page).toHaveTitle(new RegExp(` \\| `))
    expect(eventos.cuerpos).toEqual([{ kind: 'open', imageId: id }])
    await sinDesborde(page)
  })

  test('las opciones de una tarjeta descargan, comparten y reportan sin abrir la imagen', async ({ page }) => {
    await abrir(page)
    await conImagenes(page)
    const primera = tarjetas(page).first()
    const ventana = await opciones(page, primera)
    await expect(ventana.getByRole('button', { name: 'Compartir' })).toBeVisible()
    const [archivo] = await Promise.all([page.waitForEvent('download'), ventana.getByRole('link', { name: 'Descargar' }).click()])
    expect(archivo.suggestedFilename()).toMatch(/\.(png|jpg|webp)$/)
    await ventana.getByRole('button', { name: 'Reportar imagen' }).click()
    await expect(page.getByRole('dialog', { name: '¿Qué pasa con esta imagen?' })).toBeVisible()
    await expect(page).toHaveURL('/')
  })

  test('se puede reportar', async ({ page }) => {
    const reportes = escuchar(page, 'POST', /\/report$/)
    await abrir(page)
    await conImagenes(page)
    await tarjetas(page).first().getByRole('link').click()
    await page.getByRole('button', { name: 'Más opciones' }).filter({ visible: true }).click()
    await page.getByRole('menuitem', { name: 'Reportar imagen' }).click()
    const ventana = page.getByRole('dialog', { name: '¿Qué pasa con esta imagen?' })
    await expect(ventana.getByRole('radio')).toHaveCount(6)
    await ventana.getByRole('radio', { name: 'Usa una marca o un personaje' }).check()
    await ventana.getByRole('button', { name: 'Enviar reporte' }).click()
    await expect(page.getByText('Gracias. La vamos a revisar.')).toBeVisible()
    expect(reportes.cuerpos).toEqual([{ reason: 'marca' }])
  })

  test('si no existe lo dice', async ({ page }) => {
    await abrir(page, '/i/no-existe')
    await expect(page.getByRole('heading', { name: 'Esta imagen ya no está disponible' })).toBeVisible()
  })
})

test.describe('cuenta y favoritos', () => {
  test('guardar sin cuenta abre el registro y al terminar queda guardada', async ({ page, isMobile }) => {
    test.setTimeout(120_000)
    const guardados = escuchar(page, 'PUT', /\/favorites\//)
    await abrir(page)
    await conImagenes(page, 20)
    const ids = await idsVisibles(page)
    const primera = page.locator(`main [data-image="${ids[0]}"]`)
    await guardar(page, primera, isMobile)

    const ventana = page.getByRole('dialog', { name: 'Crea tu cuenta para guardarla' })
    await ventana.getByLabel('Correo').fill('mal')
    await ventana.getByLabel('Contraseña', { exact: true }).fill('corta')
    await ventana.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(ventana.getByText('Escribe un correo válido, como nombre@correo.com.')).toBeVisible()
    await expect(ventana.getByText('Usa 8 caracteres o más.')).toBeVisible()
    await expect(ventana.getByLabel('Correo')).toBeFocused()

    await ventana.getByLabel('Correo').fill(correoNuevo())
    await ventana.getByLabel('Contraseña', { exact: true }).fill(CLAVE)
    await expect(async () => {
      if (await ventana.isVisible()) await ventana.getByRole('button', { name: 'Crear cuenta' }).click()
      await expect(ventana).toBeHidden({ timeout: 4000 })
    }).toPass({ intervals: [1000, 15_000, 30_000], timeout: 80_000 })

    // Sigue en el mismo sitio, con la imagen ya guardada.
    await expect(page.getByText('Guardada en Favoritos')).toBeVisible()
    await verGuardada(page, primera, isMobile)
    expect((await idsVisibles(page)).slice(0, 5)).toEqual(ids.slice(0, 5))
    expect(guardados.cuerpos).toHaveLength(1)

    const segunda = page.locator(`main [data-image="${ids[1]}"]`)
    if (isMobile) await guardar(page, segunda, isMobile)
    else {
      // Un doble toque guarda una sola vez.
      await segunda.hover()
      await segunda.getByRole('button', { name: /^Guardar/ }).dblclick()
    }
    await verGuardada(page, segunda, isMobile)
    await expect.poll(() => guardados.cuerpos.length).toBe(2)

    await page.getByRole('link', { name: 'Favoritos' }).filter({ visible: true }).click()
    await expect(page).toHaveURL('/favoritos')
    // De la más reciente a la más antigua.
    await expect.poll(() => idsVisibles(page)).toEqual([ids[1], ids[0]])

    // Quitarla desde la imagen también la quita de la lista.
    await page.locator(`main [data-image="${ids[1]}"]`).getByRole('link').click()
    // Más rápido que esto cuenta como doble toque.
    await page.waitForTimeout(700)
    await page.getByRole('button', { name: 'Guardada' }).click()
    await expect(page.getByRole('button', { name: 'Guardar', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Volver' }).click()
    await expect.poll(() => idsVisibles(page)).toEqual([ids[0]])
  })

  test('lo guardado se reparte en tableros y se puede buscar', async ({ page }) => {
    test.setTimeout(120_000)
    await conCuenta(page)
    await abrir(page)
    const de = async (categoria: string, limit: number) => {
      const { items } = await (await page.request.post('/api/feed', { data: { category: categoria, limit } })).json() as { items: { id: string }[] }
      for (const { id } of items) expect((await page.request.put(`/api/favorites/${id}`)).ok()).toBe(true)
      return items.map(({ id }) => id)
    }
    const unas = await de('unas', 4)
    await de('moda', 1)

    await page.getByRole('link', { name: 'Favoritos' }).filter({ visible: true }).click()
    await expect.poll(() => tarjetas(page).count()).toBe(5)
    await page.getByRole('link', { name: 'Tableros' }).click()
    const tableros = page.getByRole('list', { name: 'Tableros' }).getByRole('link')
    await expect(tableros).toHaveCount(2)
    await expect(tableros.nth(0)).toContainText('Moda')
    await expect(tableros.nth(1)).toContainText('4 imágenes')
    await expect(tableros.nth(1).locator('img')).toHaveCount(3)
    await sinDesborde(page)

    await tableros.nth(1).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Uñas' })).toBeVisible()
    await expect.poll(async () => (await idsVisibles(page)).sort()).toEqual([...unas].sort())
    await page.getByRole('link', { name: 'Volver a Tableros' }).click()
    await page.getByRole('textbox', { name: 'Buscar en tus favoritos' }).fill('unas')
    await expect.poll(() => tarjetas(page).count()).toBe(4)
    await page.getByRole('textbox', { name: 'Buscar en tus favoritos' }).fill('zzzz')
    await expect(page.getByRole('heading', { name: 'No guardaste nada parecido' })).toBeVisible()
  })

  test('guardar sin conexión devuelve el botón a la verdad', async ({ page, isMobile }) => {
    test.setTimeout(120_000)
    await conCuenta(page)
    await abrir(page)
    await conImagenes(page)
    const primera = tarjetas(page).first()
    await page.route('**/api/favorites/*', (route) => route.abort('internetdisconnected'))
    await guardar(page, primera, isMobile)
    await expect(page.getByText(/^No hay conexión/)).toBeVisible()
    if (!isMobile) await verGuardada(page, primera, isMobile, false)

    await page.unroute('**/api/favorites/*')
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await expect(page.getByText('Guardada en Favoritos')).toBeVisible()
    await verGuardada(page, primera, isMobile)
  })

  test('cambiar temas, cerrar sesión y borrar la cuenta', async ({ page }) => {
    test.setTimeout(150_000)
    const correo = await conCuenta(page)
    await abrir(page, '/cuenta')
    await expect(page.getByText(correo)).toBeVisible()
    await page.getByRole('checkbox', { name: 'Arte' }).check({ force: true })
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByText('Temas guardados')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('checkbox', { name: 'Arte' })).toBeChecked()

    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL('/')
    await page.goto('/entrar?volver=/cuenta')
    await page.getByLabel('Correo').fill(correo)
    await page.getByLabel('Contraseña', { exact: true }).fill('otra-clave-mala')
    await page.getByRole('main').getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('alert')).toHaveText('El correo o la contraseña no coinciden.')
    await page.getByLabel('Contraseña', { exact: true }).fill(CLAVE)
    await page.getByRole('main').getByRole('button', { name: 'Entrar' }).click()
    await expect(page).toHaveURL('/cuenta')

    await page.getByRole('button', { name: 'Borrar cuenta' }).click()
    const ventana = page.getByRole('dialog', { name: '¿Borrar tu cuenta?' })
    await ventana.getByLabel('Tu contraseña').fill(CLAVE)
    await ventana.getByRole('button', { name: 'Borrar cuenta' }).click()
    await expect(page.getByText('Borramos tu cuenta y tus datos')).toBeVisible()
    await page.goto('/cuenta')
    await expect(page.getByRole('heading', { name: 'Guarda lo que te guste' })).toBeVisible()
  })

  test('recuperar la contraseña pide el correo y avisa si el enlace venció', async ({ page }) => {
    await page.route('**/api/auth/request-password-reset', (route) => route.fulfill({ json: { status: true } }))
    await abrir(page, '/entrar')
    await page.getByRole('link', { name: 'Olvidé mi contraseña' }).click()
    await expect(page.getByRole('heading', { name: 'Recupera tu contraseña' })).toBeVisible()
    await page.getByLabel('Correo').fill('nadie@prueba.test')
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(page.getByRole('heading', { name: 'Revisa tu correo' })).toBeVisible()

    await page.goto('/recuperar?token=vencido')
    await page.getByLabel('Contraseña nueva').fill('una-clave-nueva')
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
    await expect(page.getByRole('alert')).toHaveText('El enlace ya no sirve. Pide uno nuevo.')
    await expect(page.getByRole('link', { name: 'Pedir otro enlace' })).toBeVisible()
  })

  test('favoritos sin cuenta invita a crearla', async ({ page }) => {
    await abrir(page, '/favoritos')
    await expect(page.getByRole('heading', { name: 'Aquí verás lo que guardes' })).toBeVisible()
  })
})

test.describe('cuando algo falla', () => {
  test('el inicio sin conexión ofrece reintentar', async ({ page }) => {
    await page.route('**/api/feed', (route) => route.abort('internetdisconnected'))
    await abrir(page)
    await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible()
    await page.unroute('**/api/feed')
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await conImagenes(page, 10)
  })

  test('si falla al cargar más, conserva lo cargado', async ({ page }) => {
    let veces = 0
    let caida = true
    await page.route('**/api/feed', (route) => (++veces > 1 && caida ? route.abort('internetdisconnected') : route.continue()))
    await abrir(page)
    await conImagenes(page, 20)
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const reintentar = page.getByRole('button', { name: 'Reintentar' })
    await expect(reintentar).toBeVisible()
    expect(await tarjetas(page).count()).toBe(20)
    caida = false
    await reintentar.click()
    await conImagenes(page, 30)
  })

  test('cada lista avisa y deja reintentar', async ({ page }) => {
    await page.route('**/api/search?*', (route) => route.fulfill({ status: 500, json: { error: { code: 'error', message: 'Algo falló de nuestro lado. Inténtalo otra vez.' } } }))
    await abrir(page, '/buscar?q=comida')
    await expect(page.getByRole('alert')).toContainText('Algo falló de nuestro lado.')
    await page.unroute('**/api/search?*')
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await conImagenes(page)

    await page.route('**/api/categories', (route) => route.abort('internetdisconnected'))
    await page.goto('/buscar')
    await expect(page.getByRole('heading', { name: 'Sin conexión' })).toBeVisible()
  })

  test('una imagen que no carga deja su color y no rompe las columnas', async ({ page }) => {
    await page.route('**/files/**', (route) => route.abort())
    await abrir(page)
    await conImagenes(page, 20)
    const primera = tarjetas(page).first()
    await expect(primera.locator('img')).toHaveCSS('opacity', '0')
    expect(await primera.evaluate((li) => li.getBoundingClientRect().height)).toBeGreaterThan(80)
    expect(await primera.getByRole('link').evaluate((a) => getComputedStyle(a).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('una dirección que no existe tiene salida', async ({ page }) => {
    await abrir(page, '/nada-por-aqui')
    await expect(page.getByRole('heading', { level: 1, name: 'No encontramos esta página' })).toBeVisible()
    await page.getByRole('link', { name: 'Ir al inicio' }).click()
    await conImagenes(page)
  })
})

test('privacidad, términos y panel abren con su título', async ({ page }) => {
  for (const [ruta, titulo] of [['/privacidad', 'Privacidad'], ['/terminos', 'Términos de uso'], ['/panel', 'Panel']] as const) {
    await abrir(page, ruta)
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible()
    await expect(page).toHaveTitle(new RegExp(`^${titulo} \\|`))
    await sinDesborde(page)
  }
  await expect(page.getByRole('heading', { name: 'Esta sección es solo para el dueño' })).toBeVisible()
})
