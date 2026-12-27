/** Junta páginas sin repetir: si la lista cambió entre dos pedidos, una imagen puede venir dos veces. */
export function uniqueItems<T extends { id: string }>(pages: readonly { items: T[] }[]): T[] {
  const seen = new Set<string>()
  return pages.flatMap((page) => page.items.filter(({ id }) => !seen.has(id) && seen.add(id)))
}
