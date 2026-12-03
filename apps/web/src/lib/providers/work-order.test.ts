import { describe, expect, it } from 'vitest'
import { MAX_DESCRIPCION, buildWorkOrder, formatWorkReference, type WorkOrderInput } from './work-order'

const base: WorkOrderInput = {
  reference: 1041,
  title: 'Fuga en el garaje',
  description: 'Sale agua por el techo de la plaza 14 desde esta mañana.',
  category: 'plumbing',
  urgency: 'critical',
  lugar: 'Residencial Los Olivos',
  address: 'Calle Mayor 12, Madrid',
  unit: '3ºB',
  firmName: 'Administración Delgado',
  replyTo: 'jorge@example.com',
  firmPhone: '600 11 22 33',
  trigger: 'manual',
}

describe('formatWorkReference', () => {
  it('no inventa un número cuando no lo hay', () => {
    expect(formatWorkReference(null)).toBe('sin número')
    expect(formatWorkReference(7)).toBe('#7')
  })
})

describe('buildWorkOrder', () => {
  it('el asunto lleva lo que el proveedor necesita para no abrirlo', () => {
    expect(buildWorkOrder(base).subject).toBe(
      'Parte de trabajo #1041 · Fontanería · Residencial Los Olivos',
    )
  })

  it('el cuerpo lleva el sitio, el tipo, la urgencia y lo que escribió el vecino', () => {
    const { body } = buildWorkOrder(base)
    expect(body).toContain('Tipo: Fontanería')
    expect(body).toContain('Urgencia: Crítica')
    expect(body).toContain('Lugar: Residencial Los Olivos')
    expect(body).toContain('Dirección: Calle Mayor 12, Madrid')
    expect(body).toContain('Vivienda: 3ºB')
    expect(body).toContain('Sale agua por el techo')
    expect(body).toContain('Administración Delgado')
    expect(body).toContain('600 11 22 33')
  })

  it('sin dirección ni vivienda no deja la etiqueta vacía', () => {
    const { body } = buildWorkOrder({ ...base, address: null, unit: null })
    expect(body).not.toContain('Dirección:')
    expect(body).not.toContain('Vivienda:')
  })

  it('una categoría que no conocemos no se le enseña al proveedor en inglés', () => {
    expect(buildWorkOrder({ ...base, category: 'jardineria' }).subject).toContain('Sin clasificar')
  })

  it('recorta la descripción: el parte no es la novela del vecino', () => {
    const largo = 'a'.repeat(MAX_DESCRIPCION + 500)
    const { body } = buildWorkOrder({ ...base, description: largo })
    expect(body).toContain('…')
    expect(body.length).toBeLessThan(MAX_DESCRIPCION + 400)
  })

  it('el automático avisa de que salió solo, y le da salida al proveedor', () => {
    const { body } = buildWorkOrder({ ...base, trigger: 'auto_critical' })
    expect(body).toContain('automáticamente')
    expect(body).toContain('si no te corresponde')
  })

  it('el manual no dice que salió solo', () => {
    expect(buildWorkOrder(base).body).not.toContain('automáticamente')
  })

  it('nunca promete que la respuesta del proveedor entra en el expediente', () => {
    for (const trigger of ['manual', 'auto_critical'] as const) {
      const { body } = buildWorkOrder({ ...base, trigger })
      expect(body).not.toMatch(/expediente|incidencia|hilo/i)
      expect(body).toContain('jorge@example.com')
    }
  })
})
