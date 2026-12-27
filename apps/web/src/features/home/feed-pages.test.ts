import type { Feed, ImageCard } from '@vizora/shared'
import { expect, test, vi } from 'vitest'
import { createFeedLoader } from './feed-pages.ts'

const card = (id: string): ImageCard => ({
  id, title: id, alt: id, width: 1, height: 1, color: '#fff', src: { w320: '', w640: '', w1080: '' }, saved: false,
})
const page = (ids: string[], repeated = false): Feed => ({ items: ids.map(card), repeated })
const ids = (feed: Feed) => feed.items.map((i) => i.id)

test('cada página excluye todo lo ya cargado en la visita', async () => {
  const fetchFeed = vi.fn()
    .mockResolvedValueOnce(page(['a', 'b'])).mockResolvedValueOnce(page(['c'])).mockResolvedValueOnce(page(['d']))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  await loader.next()
  expect(ids(await loader.renew())).toEqual(['d'])
  expect(fetchFeed.mock.calls.map(([exclude]) => exclude)).toEqual([[], ['a', 'b'], ['a', 'b', 'c']])
})

test('no repite una imagen que ya está en la lista', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a', 'b'])).mockResolvedValueOnce(page(['b', 'c'], true))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  expect(ids(await loader.next())).toEqual(['c'])
})

test('renovar con la galería agotada vuelve a empezar en lugar de quedar vacío', async () => {
  const all = Array.from({ length: 60 }, (_, i) => String(i))
  const fetchFeed = vi.fn(async (exclude: string[]) => page(all.filter((id) => !exclude.includes(id)).slice(0, 60)))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  const renewed = ids(await loader.renew())
  expect(renewed.length).toBeGreaterThan(0)
  // Las últimas que vio no son las primeras en volver.
  expect(renewed).not.toContain('59')
  expect(ids(await loader.next()).some((id) => renewed.includes(id))).toBe(false)
})

test('con muy pocas imágenes, renovar las muestra otra vez', async () => {
  const fetchFeed = vi.fn(async (exclude: string[]) => page(['a', 'b'].filter((id) => !exclude.includes(id))))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  expect(ids(await loader.renew())).toEqual(['a', 'b'])
})

test('nunca manda más de 1000 excluidas', async () => {
  let n = 0
  const fetchFeed = vi.fn(async (_exclude: string[]) => page(Array.from({ length: 400 }, () => String(n++))))
  const loader = createFeedLoader(fetchFeed)
  for (let i = 0; i < 4; i++) await loader.next()
  expect(fetchFeed.mock.calls.at(-1)![0]).toHaveLength(1000)
})

test('si renovar falla, se conserva lo cargado', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a']))
    .mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(page(['b']))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  await expect(loader.renew()).rejects.toThrow('sin red')
  await loader.next()
  expect(fetchFeed.mock.calls.at(-1)![0]).toEqual(['a'])
})
