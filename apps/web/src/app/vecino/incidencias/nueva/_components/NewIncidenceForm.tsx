'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Camera, X } from 'lucide-react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

const CATEGORIES = [
  { value: 'plumbing', label: 'Fontanería' },
  { value: 'electricity', label: 'Electricidad' },
  { value: 'cleaning', label: 'Limpieza' },
  { value: 'elevator', label: 'Ascensor' },
  { value: 'structure', label: 'Estructura' },
  { value: 'access', label: 'Acceso' },
  { value: 'noise', label: 'Ruido' },
  { value: 'other', label: 'Otros' },
] as const

type Category = (typeof CATEGORIES)[number]['value']

const MIN_DESCRIPTION = 20
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB por foto
const MAX_PHOTOS = 5

interface Photo {
  file: File
  previewUrl: string
  /** Para distinguir dos ficheros con el mismo nombre al quitar uno. */
  id: string
}

const inputClass =
  'w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500'

interface Props {
  userId: string
  communityId: string | null
  /**
   * Quien alquila un piso que no está en ninguna comunidad nuestra no
   * tiene `community_id`: su incidencia cuelga de la vivienda.
   */
  tenancy: { leaseId: string; propertyId: string; unitNumber: string } | null
}

export function NewIncidenceForm({ userId, communityId, tenancy }: Props) {
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('other')
  // Fichero y blob del preview van juntos: así cada revoke tiene su creación
  // y no hace falta un efecto que los sincronice.
  const [photos, setPhotos] = useState<Photo[]>([])
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  // Quitar una foto revoca su blob en el propio manejador, que es donde se
  // sabe cuál deja de usarse. Esto solo cubre el desmontaje, que es el otro
  // momento: la lista viva se lleva en un ref porque la limpieza no puede
  // depender de ella sin correr en cada cambio.
  const photosRef = useRef(photos)
  useEffect(() => {
    photosRef.current = photos
  }, [photos])
  useEffect(() => () => {
    photosRef.current.forEach((p) => URL.revokeObjectURL(p.previewUrl))
  }, [])

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const elegidas = Array.from(e.target.files ?? [])
    // El input se limpia siempre: si no, volver a elegir el mismo fichero no
    // dispara el change y parece que la pantalla no responde.
    e.target.value = ''
    if (elegidas.length === 0) return

    const grandes = elegidas.filter((f) => f.size > MAX_BYTES)
    const validas = elegidas.filter((f) => f.size <= MAX_BYTES)
    if (grandes.length > 0) {
      toast.error(
        grandes.length === 1
          ? 'Una foto supera el límite de 10 MB y no se ha añadido'
          : `${grandes.length} fotos superan el límite de 10 MB y no se han añadido`,
      )
    }

    setPhotos((actuales) => {
      const hueco = MAX_PHOTOS - actuales.length
      if (validas.length > hueco) {
        toast.error(`Puedes adjuntar como máximo ${MAX_PHOTOS} fotos`)
      }
      const nuevas = validas.slice(0, hueco).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
        id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      }))
      return [...actuales, ...nuevas]
    })
  }

  function removePhoto(id: string) {
    setPhotos((actuales) => {
      const fuera = actuales.find((p) => p.id === id)
      if (fuera) URL.revokeObjectURL(fuera.previewUrl)
      return actuales.filter((p) => p.id !== id)
    })
  }

  // El contador de caracteres ya comunica el mínimo, así que el CTA se
  // atenúa hasta que el formulario es válido (mismo patrón que el móvil).
  const canSubmit =
    title.trim().length > 0 && description.trim().length >= MIN_DESCRIPTION

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || submitting) return

    setSubmitting(true)

    // El bucket es privado: se guardan las rutas y se firman al mostrarlas.
    const photoPaths: string[] = []

    for (const [index, { file }] of photos.entries()) {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${userId}/${Date.now()}-${index}.${ext}`
      const { data: uploaded, error: uploadError } = await supabase.storage
        .from('incidence-photos')
        .upload(path, file, { contentType: file.type || `image/${ext}` })

      if (!uploadError && uploaded) photoPaths.push(uploaded.path)
    }

    const fallidas = photos.length - photoPaths.length
    if (fallidas > 0) {
      // Las fotos son opcionales: no bloqueamos el parte por un fallo de subida.
      toast.error(
        fallidas === photos.length
          ? 'No se pudieron subir las fotos. Enviamos la incidencia sin ellas.'
          : `No se pudieron subir ${fallidas} de las ${photos.length} fotos.`,
      )
    }

    const trimmedDescription = description.trim()

    const { data: incidence, error } = await supabase
      .from('incidences')
      .insert({
        community_id: communityId,
        reported_by: userId,
        title: title.trim(),
        description: trimmedDescription,
        category,
        photo_urls: photoPaths,
        // Sin comunidad es por fuerza de alquiler, y la policy del
        // inquilino exige que lo diga explícitamente.
        ...(communityId
          ? {}
          : {
              scope: 'rental' as const,
              property_id: tenancy?.propertyId ?? null,
              lease_id: tenancy?.leaseId ?? null,
            }),
      })
      .select('id')
      .single()

    if (error || !incidence) {
      setSubmitting(false)
      toast.error('No se pudo crear la incidencia. Inténtalo de nuevo.')
      return
    }

    // Clasificación IA en background: no bloqueamos al vecino. Si falla, la
    // incidencia se queda sin respuesta automática y nadie se entera, así que
    // al menos dejamos rastro del código en la consola.
    fetch('/api/ai/classify-incidence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        incidenceId: incidence.id,
        description: trimmedDescription,
      }),
    })
      .then((res) => {
        if (!res.ok) console.warn('[classify-incidence] respondió', res.status)
      })
      .catch(() => null)

    toast.success('Incidencia enviada. El administrador la revisará pronto.')
    router.push(`/vecino/incidencias/${incidence.id}`)
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl rounded-2xl bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] p-6"
    >
      <div className="mb-5">
        <label htmlFor="title" className="block text-ink-soft text-sm font-medium mb-2">
          Título *
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ej: Gotera en el techo del portal"
          maxLength={120}
          required
          className={inputClass}
        />
      </div>

      <div className="mb-5">
        <label
          htmlFor="description"
          className="block text-ink-soft text-sm font-medium mb-2"
        >
          Descripción *{' '}
          <span className="text-ink-faint font-normal">
            (mín. {MIN_DESCRIPTION} caracteres)
          </span>
        </label>
        <textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe la incidencia con el mayor detalle posible..."
          rows={5}
          required
          className={`${inputClass} min-h-32 resize-y`}
        />
        <p
          aria-live="polite"
          className={`text-xs mt-1 text-right ${
            description.length >= MIN_DESCRIPTION
              ? 'text-green-600 dark:text-green-400'
              : 'text-ink-faint'
          }`}
        >
          {description.length} caracteres
        </p>
      </div>

      <fieldset className="mb-5">
        <legend className="text-ink-soft text-sm font-medium mb-2">Categoría</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setCategory(value)}
              aria-pressed={category === value}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                category === value
                  ? 'bg-brand text-white'
                  : 'bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] text-ink-soft hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mb-8">
        <label htmlFor="photo" className="block text-ink-soft text-sm font-medium mb-2">
          Fotos{' '}
          <span className="text-ink-faint font-normal">
            (opcional, hasta {MAX_PHOTOS})
          </span>
        </label>

        {/* El input nativo enseña "Ningún archivo seleccionado" y no acepta
            estilos: lo ocultamos y usamos el label como zona de subida, igual
            que en la app móvil. */}
        <input
          id="photo"
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handlePick}
          className="sr-only"
        />

        {photos.length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2 p-0">
            {photos.map(({ id, previewUrl, file }, index) => (
              <li key={id} className="relative list-none">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={`Previsualización de la foto ${index + 1}: ${file.name}`}
                  className="h-28 w-28 rounded-lg border border-[color:var(--glass-border)] object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(id)}
                  aria-label={`Quitar la foto ${index + 1}`}
                  className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-[color:var(--c-violet)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {photos.length < MAX_PHOTOS && (
          <label
            htmlFor="photo"
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand/30 bg-brand/5 text-ink-soft transition-colors hover:border-brand/60 hover:bg-brand/10 hover:text-ink focus-within:outline-2 focus-within:outline-[color:var(--c-violet)] ${
              photos.length === 0 ? 'h-32' : 'h-20'
            }`}
          >
            <Camera className="h-7 w-7" strokeWidth={1.5} />
            <span className="text-sm">
              {photos.length === 0 ? 'Adjuntar fotos' : 'Añadir otra foto'}
            </span>
          </label>
        )}

        {photos.length === 0 && (
          <p className="mt-2 text-xs text-ink-faint">
            Las fotos ayudan al administrador a entender la incidencia.
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit || submitting}
        className="rounded-full px-5 py-2.5 text-sm font-medium bg-brand hover:bg-brand-soft text-white disabled:opacity-50"
      >
        {submitting ? 'Enviando…' : 'Enviar incidencia'}
      </button>
    </form>
  )
}
