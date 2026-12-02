'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { parseEurosToCents, formatCents, LEASE_STATUS_LABEL, type LeaseStatus } from '@/lib/rentals'
import { INPUT_CLASS, Field, DialogButtons, TriggerButton } from './fields'

export interface PropertyOption {
  id: string
  unit_number: string
  /** El nombre de la comunidad, o la dirección si el piso está fuera. */
  community_name: string | null
}

export interface LeaseForEdit {
  id: string
  property_id: string
  tenant_name: string
  tenant_phone: string | null
  tenant_email: string | null
  starts_on: string
  ends_on: string | null
  rent_cents: number
  deposit_cents: number | null
  status: string
}

interface BaseProps {
  firmId: string
  properties: PropertyOption[]
  trigger: string
}

type Props =
  | (BaseProps & { mode: 'create'; lease?: never })
  | (BaseProps & { mode: 'edit'; lease: LeaseForEdit })

const ESTADOS: LeaseStatus[] = ['draft', 'active', 'ended']

export function LeaseDialog(props: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const esEdicion = props.mode === 'edit'
  const [propertyId, setPropertyId] = useState(
    esEdicion ? props.lease.property_id : (props.properties[0]?.id ?? ''),
  )
  const [tenantName, setTenantName] = useState(esEdicion ? props.lease.tenant_name : '')
  const [tenantPhone, setTenantPhone] = useState(esEdicion ? (props.lease.tenant_phone ?? '') : '')
  const [tenantEmail, setTenantEmail] = useState(esEdicion ? (props.lease.tenant_email ?? '') : '')
  const [startsOn, setStartsOn] = useState(esEdicion ? props.lease.starts_on : '')
  const [endsOn, setEndsOn] = useState(esEdicion ? (props.lease.ends_on ?? '') : '')
  const [rent, setRent] = useState(
    esEdicion ? (props.lease.rent_cents / 100).toFixed(2).replace('.', ',') : '',
  )
  const [deposit, setDeposit] = useState(
    esEdicion && props.lease.deposit_cents != null
      ? (props.lease.deposit_cents / 100).toFixed(2).replace('.', ',')
      : '',
  )
  const [status, setStatus] = useState(esEdicion ? props.lease.status : 'active')

  const supabase = createSupabaseBrowserClient()

  async function submit(e: React.FormEvent) {
    e.preventDefault()

    if (!propertyId) {
      toast.error('Elige la vivienda. Si no está, créala primero.')
      return
    }
    if (!tenantName.trim()) {
      toast.error('El contrato necesita el nombre del inquilino')
      return
    }
    if (!startsOn) {
      toast.error('Falta la fecha de inicio')
      return
    }
    if (endsOn && endsOn < startsOn) {
      toast.error('La fecha de fin es anterior a la de inicio')
      return
    }

    const rentCents = parseEurosToCents(rent)
    if (rentCents === null) {
      toast.error('La renta no se entiende. Escríbela como 750 o 750,50.')
      return
    }

    let depositCents: number | null = null
    if (deposit.trim()) {
      depositCents = parseEurosToCents(deposit)
      if (depositCents === null) {
        toast.error('La fianza no se entiende. Escríbela como 1500 o 1.500,00.')
        return
      }
    }

    startTransition(async () => {
      const payload = {
        property_id: propertyId,
        tenant_name: tenantName.trim(),
        tenant_phone: tenantPhone.trim() || null,
        tenant_email: tenantEmail.trim() || null,
        starts_on: startsOn,
        ends_on: endsOn || null,
        rent_cents: rentCents,
        deposit_cents: depositCents,
        status,
      }

      const { error } = esEdicion
        ? await supabase.from('leases').update(payload).eq('id', props.lease.id)
        : await supabase.from('leases').insert({ ...payload, firm_id: props.firmId })

      if (error) {
        // El índice parcial leases_one_active_per_property es lo que impide
        // dos contratos vigentes sobre el mismo piso.
        const duplicado = error.code === '23505'
        toast.error(
          duplicado
            ? 'Esa vivienda ya tiene un contrato vigente. Termina el anterior primero.'
            : `No se pudo guardar: ${error.message}`,
        )
        return
      }

      toast.success(esEdicion ? 'Contrato actualizado' : 'Contrato creado')
      setOpen(false)
      router.refresh()
    })
  }

  const rentPreview = parseEurosToCents(rent)

  return (
    <>
      <TriggerButton isCreate={!esEdicion} onClick={() => setOpen(true)}>
        {props.trigger}
      </TriggerButton>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={esEdicion ? 'Editar contrato' : 'Nuevo contrato'}
        busy={pending}
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Vivienda">
            <select
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              className={INPUT_CLASS}
            >
              {props.properties.length === 0 && (
                <option value="">Todavía no hay viviendas dadas de alta</option>
              )}
              {props.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.unit_number} · {p.community_name ?? 'Fuera de tus comunidades'}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Inquilino">
            <input
              type="text"
              required
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder="Lucía Fernández"
              className={INPUT_CLASS}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Teléfono">
              <input
                type="tel"
                value={tenantPhone}
                onChange={(e) => setTenantPhone(e.target.value)}
                placeholder="600 000 000"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={tenantEmail}
                onChange={(e) => setTenantEmail(e.target.value)}
                placeholder="lucia@example.com"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <p className="text-xs text-ink-faint -mt-2">
            Con el teléfono aquí, lo que el inquilino escriba al WhatsApp de incidencias
            entra solo y queda atado a esta vivienda.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Inicio">
              <input
                type="date"
                required
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Fin (opcional)">
              <input
                type="date"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Renta mensual">
              <input
                type="text"
                inputMode="decimal"
                required
                value={rent}
                onChange={(e) => setRent(e.target.value)}
                placeholder="750"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="Fianza (opcional)">
              <input
                type="text"
                inputMode="decimal"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
                placeholder="1.500"
                className={INPUT_CLASS}
              />
            </Field>
          </div>

          {rent.trim() !== '' && (
            <p className="text-xs text-ink-faint -mt-2">
              {rentPreview === null
                ? 'No entiendo ese importe.'
                : `Se guardará como ${formatCents(rentPreview)} al mes.`}
            </p>
          )}

          <Field label="Estado">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className={INPUT_CLASS}
            >
              {ESTADOS.map((s) => (
                <option key={s} value={s}>{LEASE_STATUS_LABEL[s]}</option>
              ))}
            </select>
          </Field>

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
