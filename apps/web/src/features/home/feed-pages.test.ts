import type { Feed, ImageCard } from '@vizora/shared'
import { expect, test, vi } from 'vitest'
import { createFeedLoader, type FeedAsk } from './feed-pages.ts'

const card = (id: string): ImageCard => ({
  id, title: id, alt: id, width: 1, height: 1, color: '#fff', src: { w320: '', w640: '', w1080: '' }, saved: false,
})
const page = (ids: string[], repeated = false): Feed => ({ items: ids.map(card), repeated })
const ids = (feed: Feed) => feed.items.map((i) => i.id)
const asked = (fetchFeed: { mock: { calls: unknown[][] } }) => fetchFeed.mock.calls.map(([ask]) => ask as FeedAsk)

test('cada página excluye lo ya cargado en la lista', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a', 'b'])).mockResolvedValueOnce(page(['c']))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  await loader.next()
  expect(asked(fetchFeed)).toEqual([{ exclude: [], shown: [] }, { exclude: ['a', 'b'], shown: ['a', 'b'] }])
})

test('renovar empieza otra lista y deja lo ya mostrado para el final', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a', 'b'])).mockResolvedValueOnce(page(['c', 'a'])).mockResolvedValueOnce(page(['d']))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  expect(ids(await loader.renew())).toEqual(['c', 'a'])
  await loader.next()
  expect(asked(fetchFeed).slice(1)).toEqual([
    { exclude: [], shown: ['a', 'b'] }, { exclude: ['c', 'a'], shown: ['b', 'c', 'a'] },
  ])
})

test('al recargar la página, lo que se mostró antes va al final', async () => {
  let kept: string[] = []
  const memory = { read: () => kept, write: (shown: string[]) => { kept = shown } }
  const first = createFeedLoader(async () => page(['a', 'b']), memory)
  await first.next()
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['c']))
  await createFeedLoader(fetchFeed, memory).next()
  expect(asked(fetchFeed)).toEqual([{ exclude: [], shown: ['a', 'b'] }])
})

test('no repite una imagen que ya está en la lista', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a', 'b'])).mockResolvedValueOnce(page(['b', 'c'], true))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  expect(ids(await loader.next())).toEqual(['c'])
})

test('nunca manda más de 1000 excluidas', async () => {
  let n = 0
  const fetchFeed = vi.fn(async (_ask: FeedAsk) => page(Array.from({ length: 400 }, () => String(n++))))
  const loader = createFeedLoader(fetchFeed)
  for (let i = 0; i < 4; i++) await loader.next()
  expect(asked(fetchFeed).at(-1)!.exclude).toHaveLength(1000)
  expect(asked(fetchFeed).at(-1)!.shown.length).toBeLessThanOrEqual(1000)
})

test('si renovar falla, se conserva lo cargado', async () => {
  const fetchFeed = vi.fn().mockResolvedValueOnce(page(['a']))
    .mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(page(['b']))
  const loader = createFeedLoader(fetchFeed)
  await loader.next()
  await expect(loader.renew()).rejects.toThrow('sin red')
  await loader.next()
  expect(asked(fetchFeed).at(-1)!.exclude).toEqual(['a'])
})
