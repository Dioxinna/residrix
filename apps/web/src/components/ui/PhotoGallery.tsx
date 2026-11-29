'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

interface Props {
  urls: string[]
  /** Qué se está mirando, para el texto alternativo. */
  subject?: string
}

/**
 * Las fotos de una incidencia, con visor a tamaño completo.
 *
 * El visor va sobre el <dialog> nativo, como el resto de los modales de la
 * aplicación: showModal() ya trae atrapado el foco, cierre con Escape, vuelta
 * del foco al disparador y fondo inerte, sin gestionarlo a mano.
 */
export function PhotoGallery({ urls, subject = 'la incidencia' }: Props) {
  const [openAt, setOpenAt] = useState<number | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dlg = dialogRef.current
    if (!dlg) return
    if (openAt !== null && !dlg.open) dlg.showModal()
    if (openAt === null && dlg.open) dlg.close()
  }, [openAt])

  const move = useCallback(
    (delta: number) => {
      setOpenAt((at) => (at === null ? at : (at + delta + urls.length) % urls.length))
    },
    [urls.length],
  )

  if (urls.length === 0) return null

  const label = (index: number) =>
    urls.length === 1
      ? `Foto de ${subject}`
      : `Foto ${index + 1} de ${urls.length} de ${subject}`

  return (
    <>
      <ul className="mt-4 flex flex-wrap gap-2 p-0">
        {urls.map((url, index) => (
          <li key={url} className="list-none">
            <button
              type="button"
              onClick={() => setOpenAt(index)}
              aria-label={`Ampliar ${label(index).toLowerCase()}`}
              className="block overflow-hidden rounded-lg border border-[color:var(--glass-border)] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-[color:var(--c-violet)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={label(index)}
                /* Con una sola foto se ve en grande; con varias, en tira de
                   miniaturas para que quepan sin empujar el hilo hacia abajo. */
                className={
                  urls.length === 1
                    ? 'max-h-72 w-auto max-w-full object-contain'
                    : 'h-24 w-24 object-cover'
                }
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={openAt === null ? 'Foto' : label(openAt)}
        onCancel={(e) => {
          e.preventDefault()
          setOpenAt(null)
        }}
        onClick={(e) => {
          // Solo el clic que cae en el propio dialog, es decir en el fondo.
          if (e.target === dialogRef.current) setOpenAt(null)
        }}
        onKeyDown={(e) => {
          if (urls.length < 2) return
          if (e.key === 'ArrowRight') { e.preventDefault(); move(1) }
          if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1) }
        }}
        className="m-auto max-h-[92vh] max-w-[92vw] bg-transparent p-0 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
      >
        {openAt !== null && (
          <div className="relative flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={urls[openAt]}
              alt={label(openAt)}
              className="max-h-[92vh] max-w-[92vw] rounded-lg object-contain"
            />

            <button
              type="button"
              onClick={() => setOpenAt(null)}
              aria-label="Cerrar"
              className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
            >
              <X size={20} />
            </button>

            {urls.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => move(-1)}
                  aria-label="Foto anterior"
                  className="absolute top-1/2 left-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronLeft size={22} />
                </button>
                <button
                  type="button"
                  onClick={() => move(1)}
                  aria-label="Foto siguiente"
                  className="absolute top-1/2 right-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
                >
                  <ChevronRight size={22} />
                </button>
                <p
                  aria-live="polite"
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white"
                >
                  {openAt + 1} de {urls.length}
                </p>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}
