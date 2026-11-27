/**
 * Tipografía de los documentos legales. Son textos largos que nadie lee por
 * gusto: medida corta, interlineado amplio y jerarquía marcada por tamaño,
 * no por color, para que se sigan igual de bien impresos o en modo oscuro.
 */

export function Titulo({ children, actualizado }: { children: React.ReactNode; actualizado?: string }) {
  return (
    <header className="mb-10">
      <h1 className="text-3xl font-bold tracking-tight text-ink">{children}</h1>
      {actualizado && (
        <p className="mt-2 text-sm text-ink-faint">En vigor desde el {actualizado}</p>
      )}
    </header>
  )
}

export function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-9">
      <h2 className="mb-3 text-lg font-semibold text-ink">{titulo}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-ink-soft">{children}</div>
    </section>
  )
}

export function Lista({ children }: { children: React.ReactNode }) {
  return <ul className="ml-5 list-disc space-y-2 marker:text-ink-faint">{children}</ul>
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const pendiente = valor.startsWith('PENDIENTE')
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="font-medium text-ink">{etiqueta}:</dt>
      <dd className={pendiente ? 'font-medium text-red-600 dark:text-red-400' : ''}>{valor}</dd>
    </div>
  )
}
