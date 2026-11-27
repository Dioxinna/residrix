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
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

const inputClass =
  'w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-lg px-3 py-2.5 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500'

interface Props {
  userId: string
  communityId: string
}

export function NewIncidenceForm({ userId, communityId }: Props) {
  const router = useRouter()
  const supabase = createSupabaseBrowserClient()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('other')
  // Fichero y blob del preview van juntos: así cada revoke tiene su creación
  // y no hace falta un efecto que los sincronice.
  const [photo, setPhoto] = useState<{ file: File; previewUrl: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const previewUrl = photo?.previewUrl ?? null

  // El efecto solo libera: su limpieza corre al cambiar de foto y al
  // desmontar, que son los dos momentos en que el blob deja de usarse.
  useEffect(() => {
    if (!photo) return
    const { previewUrl: url } = photo
    return () => URL.revokeObjectURL(url)
  }, [photo])

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX_BYTES) {
      toast.error('La foto supera el límite de 10 MB')
      e.target.value = ''
      return
    }
    setPhoto({ file, previewUrl: URL.createObjectURL(file) })
  }

  function removePhoto() {
    setPhoto(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  // El contador de caracteres ya comunica el mínimo, así que el CTA se
  // atenúa hasta que el formulario es válido (mismo patrón que el móvil).
  const canSubmit =
    title.trim().length > 0 && description.trim().length >= MIN_DESCRIPTION

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit || submitting) return

    setSubmitting(true)

    let photoUrl: string | null = null

    if (photo) {
      const { file } = photo
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const path = `${userId}/${Date.now()}.${ext}`
      const { data: uploaded, error: uploadError } = await supabase.storage
        .from('incidence-photos')
        .upload(path, file, { contentType: file.type || `image/${ext}` })

      if (uploadError || !uploaded) {
        // La foto es opcional: no bloqueamos el parte por un fallo de subida.
        toast.error('No se pudo subir la foto. Enviamos la incidencia sin ella.')
      } else {
        const { data } = supabase.storage
          .from('incidence-photos')
          .getPublicUrl(uploaded.path)
        photoUrl = data.publicUrl
      }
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
        photo_url: photoUrl,
      })
      .select('id')
      .single()

    if (error || !incidence) {
      setSubmitting(false)
      toast.error('No se pudo crear la incidencia. Inténtalo de nuevo.')
      return
    }

    // Clasificación IA en background: no bloqueamos al vecino.
    fetch('/api/ai/classify-incidence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        incidenceId: incidence.id,
        description: trimmedDescription,
      }),
    }).catch(() => null)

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
          Foto <span className="text-ink-faint font-normal">(opcional)</span>
        </label>

        {/* El input nativo enseña "Ningún archivo seleccionado" y no acepta
            estilos: lo ocultamos y usamos el label como zona de subida, igual
            que en la app móvil. */}
        <input
          id="photo"
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handlePick}
          className="sr-only"
        />

        {!previewUrl && (
          <label
            htmlFor="photo"
            className="flex h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand/30 bg-brand/5 text-ink-soft transition-colors hover:border-brand/60 hover:bg-brand/10 hover:text-ink focus-within:outline-2 focus-within:outline-[color:var(--c-violet)]"
          >
            <Camera className="h-7 w-7" strokeWidth={1.5} />
            <span className="text-sm">Adjuntar foto</span>
          </label>
        )}

        {previewUrl && (
          <div className="relative inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Previsualización de la foto adjunta"
              className="max-h-56 rounded-lg border border-[color:var(--glass-border)] object-cover"
            />
            <button
              type="button"
              onClick={removePhoto}
              aria-label="Quitar foto"
              className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] text-ink-soft hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {!previewUrl && (
          <p className="mt-2 text-xs text-ink-faint">
            Una foto ayuda al administrador a entender la incidencia.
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
