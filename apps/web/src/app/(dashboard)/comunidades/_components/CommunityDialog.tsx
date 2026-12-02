'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'

export interface CommunityRow {
  id: string
  name: string
  address: string
  city: string
  postal_code: string
  units_count: number
}

interface BaseProps {
  firmId: string
  trigger: string
}

type Props =
  | (BaseProps & { mode: 'create'; community?: never })
  | (BaseProps & { mode: 'edit'; community: CommunityRow })

export function CommunityDialog(props: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(props.mode === 'edit' ? props.community.name : '')
  const [address, setAddress] = useState(props.mode === 'edit' ? props.community.address : '')
  const [city, setCity] = useState(props.mode === 'edit' ? props.community.city : '')
  const [postal, setPostal] = useState(props.mode === 'edit' ? props.community.postal_code : '')
  const [units, setUnits] = useState(props.mode === 'edit' ? String(props.community.units_count) : '')

  const supabase = createSupabaseBrowserClient()

  function reset() {
    if (props.mode === 'create') {
      setName(''); setAddress(''); setCity(''); setPostal(''); setUnits('')
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const unitsNum = parseInt(units, 10)
    if (!name.trim() || !address.trim() || !city.trim() || !postal.trim()) {
      toast.error('Faltan campos obligatorios')
      return
    }
    // Las unidades son lo que se factura, así que un cero silencioso aquí
    // sale gratis y no debería.
    if (isNaN(unitsNum) || unitsNum < 1) {
      toast.error('Di cuántas viviendas y locales tiene la comunidad')
      return
    }

    startTransition(async () => {
      const payload = {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        postal_code: postal.trim(),
        units_count: unitsNum,
      }

      const { error } =
        props.mode === 'create'
          ? await supabase.from('communities').insert({ ...payload, firm_id: props.firmId })
          : await supabase.from('communities').update(payload).eq('id', props.community.id)

      if (error) {
        toast.error(`No se pudo guardar: ${error.message}`)
        return
      }
      toast.success(props.mode === 'create' ? 'Comunidad creada' : 'Comunidad actualizada')
      reset()
      setOpen(false)
      router.refresh()
    })
  }

  const isCreate = props.mode === 'create'

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={
          isCreate
            ? 'bg-brand hover:bg-brand-soft text-white text-sm font-medium px-4 py-2 rounded'
            : 'inline-flex items-center min-h-9 px-2 text-brand hover:text-brand-soft text-sm'
        }
      >
        {props.trigger}
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={isCreate ? 'Nueva comunidad' : 'Editar comunidad'}
        busy={pending}
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nombre">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Edificio Mar Azul"
              className="w-full bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </Field>

          <Field label="Dirección">
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Calle Mayor 123"
              className="w-full bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Ciudad">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Madrid"
                className="w-full bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </Field>

            <Field label="Código postal">
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={5}
                value={postal}
                onChange={(e) => setPostal(e.target.value)}
                placeholder="28001"
                className="w-full bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </Field>
          </div>

          <Field label="Viviendas y locales">
            <input
              type="number"
              required
              min={1}
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              placeholder="30"
              className="w-full bg-surface border border-(--glass-border) rounded px-3 py-2 text-sm text-ink placeholder:text-placeholder focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
            <span className="block text-xs text-ink-faint mt-1">
              El mismo número que usas en el presupuesto de la comunidad. Los garajes y
              trasteros no cuentan, ni para ti ni para tu factura.
            </span>
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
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
        </form>
      </Modal>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-ink-soft mb-1">{label}</span>
      {children}
    </label>
  )
}
