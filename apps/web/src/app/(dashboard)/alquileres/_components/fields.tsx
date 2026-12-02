/**
 * Los dos diálogos de alquileres comparten la misma pinta que el de
 * proveedores. En vez de copiar la clase larga dos veces más, vive aquí.
 */
export const INPUT_CLASS =
  'w-full bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus-visible:outline-2 focus-visible:outline-[color:var(--c-violet)]'

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-ink-soft mb-1">{label}</span>
      {children}
    </label>
  )
}

export function DialogButtons({
  pending,
  isCreate,
  onCancel,
}: {
  pending: boolean
  isCreate: boolean
  onCancel: () => void
}) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={pending}
        className="text-sm px-4 py-2 rounded text-ink-soft hover:text-ink"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={pending}
        className="bg-brand hover:bg-brand-soft disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded"
      >
        {pending ? 'Guardando…' : isCreate ? 'Crear' : 'Guardar'}
      </button>
    </div>
  )
}

export function TriggerButton({
  isCreate,
  children,
  onClick,
}: {
  isCreate: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        isCreate
          ? 'bg-brand hover:bg-brand-soft text-white text-sm font-medium px-4 py-2 rounded'
          : 'inline-flex items-center min-h-9 px-2 text-brand hover:text-brand-soft text-sm'
      }
    >
      {children}
    </button>
  )
}
