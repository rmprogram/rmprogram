import type { ReactNode } from 'react'
import { usePage } from '../../lib/use-page.ts'

/** Marco común de los textos legales. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  usePage(title)
  return (
    <article className="mx-auto max-w-2xl px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8 md:pt-12">
      <h1 tabIndex={-1} className="text-3xl font-bold md:text-4xl">{title}</h1>
      <p className="mt-2 text-suave">Última actualización: {updated}</p>
      <div
        className="mt-4 leading-relaxed [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-8 [&_h2]:mb-2 [&_h2]:text-xl
          [&_h2]:font-bold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5"
      >
        {children}
      </div>
    </article>
  )
}
