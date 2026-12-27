/** Minúsculas, sin tildes, sin signos y con un solo espacio. */
export function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** Texto con el que se representa una imagen para buscar por significado. */
export function embeddingText(input: { title: string; description: string; tags: string[]; category?: string }): string {
  return [input.category, input.title, input.description, input.tags.join(', ')].filter(Boolean).join('. ')
}
