'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { INPUT_CLASS, Field, DialogButtons, TriggerButton } from './fields'

export interface OwnerOption {
  id: string
  full_name: string
  phone?: string | null
  email?: string | null
}

export interface CommunityOption {
  id: string
  name: string
}

export interface PropertyForEdit {
  id: string
  unit_number: string
  community_id: string | null
  owner_id: string | null
  kind: string
  address: string | null
  city: string | null
  postal_code: string | null
}

interface BaseProps {
  firmId: string
  communities: CommunityOption[]
  owners: OwnerOption[]
  trigger: string
  /** Con qué tipo se abre el diálogo al crear. */
  defaultKind?: 'community' | 'rental'
}

type Props =
  | (BaseProps & { mode: 'create'; property?: never })
  | (BaseProps & { mode: 'edit'; property: PropertyForEdit })

/** Valor del select cuando se va a dar de alta un propietario nuevo. */
const NUEVO = '__nuevo__'
/** Valor del select de comunidad para un piso que no está en ninguna nuestra. */
const SUELTO = ''

export function PropertyDialog(props: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const esEdicion = props.mode === 'edit'
  const [kind, setKind] = useState<string>(
    esEdicion ? props.property.kind : (props.defaultKind ?? 'community'),
  )
  const [communityId, setCommunityId] = useState(
    esEdicion
      ? (props.property.community_id ?? SUELTO)
      : (props.defaultKind === 'rental' ? SUELTO : (props.communities[0]?.id ?? SUELTO)),
  )
  const [unitNumber, setUnitNumber] = useState(esEdicion ? props.property.unit_number : '')
  const [address, setAddress] = useState(esEdicion ? (props.property.address ?? '') : '')
  const [city, setCity] = useState(esEdicion ? (props.property.city ?? '') : '')
  const [postalCode, setPostalCode] = useState(
    esEdicion ? (props.property.postal_code ?? '') : '',
  )
  const [ownerId, setOwnerId] = useState(esEdicion ? (props.property.owner_id ?? '') : '')
  const [ownerName, setOwnerName] = useState('')
  const [ownerPhone, setOwnerPhone] = useState('')
  const [ownerEmail, setOwnerEmail] = useState('')

  const supabase = createSupabaseBrowserClient()

  // Un piso de comunidad siempre está en una comunidad nuestra; uno de
  // alquiler puede estar en un edificio que lleve otro administrador, y
  // entonces necesita su propia dirección.
  const sinComunidad = communityId === SUELTO

  async function submit(e: React.FormEvent) {
    e.preventDefault()

    if (!unitNumber.trim()) {
      toast.error('La vivienda necesita un número o letra')
      return
    }
    if (kind === 'community' && sinComunidad) {
      toast.error('Un piso de comunidad tiene que estar en una de tus comunidades')
      return
    }
    if (sinComunidad && !address.trim()) {
      toast.error('Un piso fuera de tus comunidades necesita dirección')
      return
    }
    if (ownerId === NUEVO && !ownerName.trim()) {
      toast.error('El propietario nuevo necesita un nombre')
      return
    }

    startTransition(async () => {
      let propietario = ownerId === NUEVO ? null : ownerId || null

      // Un propietario nuevo se crea aquí mismo: obligar a salir a otra
      // pantalla para dar de alta un nombre es fricción sin motivo.
      if (ownerId === NUEVO) {
        const { data, error } = await supabase
          .from('owners')
          .insert({
            firm_id: props.firmId,
            full_name: ownerName.trim(),
            phone: ownerPhone.trim() || null,
            email: ownerEmail.trim() || null,
          })
          .select('id')
          .single()

        if (error || !data) {
          toast.error(`No se pudo crear el propietario: ${error?.message ?? ''}`)
          return
        }
        propietario = data.id
      }

      const payload = {
        community_id: sinComunidad ? null : communityId,
        unit_number: unitNumber.trim(),
        owner_id: propietario,
        kind,
        address: address.trim() || null,
        city: city.trim() || null,
        postal_code: postalCode.trim() || null,
      }

      const { error } = esEdicion
        ? await supabase.from('properties').update(payload).eq('id', props.property.id)
        : await supabase.from('properties').insert({ ...payload, firm_id: props.firmId })

      if (error) {
        // El índice único (community_id, unit_number) es lo que impide dos
        // «2ºC» en el mismo edificio.
        const duplicado = error.code === '23505'
        toast.error(
          duplicado
            ? 'Esa vivienda ya está dada de alta en esa comunidad'
            : `No se pudo guardar: ${error.message}`,
        )
        return
      }

      toast.success(esEdicion ? 'Vivienda actualizada' : 'Vivienda creada')
      setOpen(false)
      if (!esEdicion) {
        setUnitNumber('')
        setAddress('')
        setCity('')
        setPostalCode('')
        setOwnerId('')
        setOwnerName('')
        setOwnerPhone('')
        setOwnerEmail('')
      }
      router.refresh()
    })
  }

  return (
    <>
      <TriggerButton isCreate={!esEdicion} onClick={() => setOpen(true)}>
        {props.trigger}
      </TriggerButton>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={esEdicion ? 'Editar vivienda' : 'Nueva vivienda'}
        busy={pending}
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Tipo">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="community">Piso de una comunidad que administras</option>
              <option value="rental">Piso que gestionas en alquiler</option>
            </select>
          </Field>

          <Field label="Comunidad">
            <select
              value={communityId}
              onChange={(e) => setCommunityId(e.target.value)}
              className={INPUT_CLASS}
            >
              {kind === 'rental' && (
                <option value={SUELTO}>Fuera de tus comunidades</option>
              )}
              {props.communities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
              {props.communities.length === 0 && kind === 'community' && (
                <option value={SUELTO}>Sin comunidades dadas de alta</option>
              )}
            </select>
          </Field>

          <Field label="Vivienda">
            <input
              type="text"
              required
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              placeholder="2ºC"
              className={INPUT_CLASS}
            />
          </Field>

          {sinComunidad && (
            <div className="border border-[color:var(--glass-border)] rounded-lg p-3 space-y-3">
              <Field label="Dirección">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Calle Mayor 14"
                  className={INPUT_CLASS}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Ciudad">
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Valencia"
                    className={INPUT_CLASS}
                  />
                </Field>
                <Field label="Código postal">
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="46001"
                    className={INPUT_CLASS}
                  />
                </Field>
              </div>
              <p className="text-xs text-ink-faint">
                Este piso no pertenece a ninguna comunidad tuya. Sus incidencias serán
                solo del alquiler y no aparecerán en el panel de ningún edificio.
              </p>
            </div>
          )}

          <Field label="Propietario (opcional)">
            <select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">Sin asignar</option>
              {props.owners.map((o) => (
                <option key={o.id} value={o.id}>{o.full_name}</option>
              ))}
              <option value={NUEVO}>➕ Propietario nuevo…</option>
            </select>
          </Field>

          {ownerId === NUEVO && (
            <div className="border border-[color:var(--glass-border)] rounded-lg p-3 space-y-3">
              <Field label="Nombre del propietario">
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="María Ortega"
                  className={INPUT_CLASS}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Teléfono">
                  <input
                    type="tel"
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value)}
                    placeholder="600 000 000"
                    className={INPUT_CLASS}
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="maria@example.com"
                    className={INPUT_CLASS}
                  />
                </Field>
              </div>
              <p className="text-xs text-ink-faint">
                El propietario no tiene acceso a la aplicación todavía. Estos datos son
                para que tú le localices.
              </p>
            </div>
          )}

          <DialogButtons
            pending={pending}
            isCreate={!esEdicion}
            onCancel={() => setOpen(false)}
          />
        </form>
      </Modal>
    </>
  )
}
