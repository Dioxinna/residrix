import { describe, it, expect } from 'vitest'
import { summarize, deliveryLabel, PACING_DROP } from './summary'
import { avanza } from './delivery'

describe('summarize', () => {
  it('separa lo entregado de lo que Meta todavía no ha contestado', () => {
    const r = summarize([
      { status: 'read', error_code: null },
      { status: 'delivered', error_code: null },
      { status: 'sent', error_code: null },
      { status: 'accepted', error_code: null },
    ])
    expect(r).toEqual({ total: 4, entregados: 2, enCamino: 2, fallidos: 0, descartados: 0 })
  })

  it('cuenta el descarte por pacing aparte del resto de fallos', () => {
    // No es el mismo problema: uno es un teléfono que no recibe y el otro es
    // WhatsApp limitándonos a nosotros, y la respuesta del despacho cambia.
    const r = summarize([
      { status: 'failed', error_code: PACING_DROP },
      { status: 'failed', error_code: 131026 },
      { status: 'delivered', error_code: null },
    ])
    expect(r.fallidos).toBe(2)
    expect(r.descartados).toBe(1)
    expect(r.entregados).toBe(1)
  })
})

describe('deliveryLabel', () => {
  it('nunca dice «enviado» de algo que Meta no ha confirmado', () => {
    const texto = deliveryLabel(summarize([{ status: 'accepted', error_code: null }]))
    expect(texto).toBe('WhatsApp: 1 en camino de 1.')
    expect(texto).not.toMatch(/entregad|enviad/i)
  })

  it('nombra el descarte cuando es todo lo que falló', () => {
    const texto = deliveryLabel(
      summarize([
        { status: 'delivered', error_code: null },
        { status: 'failed', error_code: PACING_DROP },
      ]),
    )
    expect(texto).toBe('WhatsApp: 1 entregados · 1 descartados por WhatsApp de 2.')
  })

  it('no nombra el descarte si hubo fallos de otro tipo mezclados', () => {
    const texto = deliveryLabel(
      summarize([
        { status: 'failed', error_code: PACING_DROP },
        { status: 'failed', error_code: 131026 },
      ]),
    )
    expect(texto).toBe('WhatsApp: 2 sin entregar de 2.')
  })

  it('dice que no salió cuando no había a quién mandarlo', () => {
    expect(deliveryLabel(summarize([]))).toMatch(/ningún teléfono vinculado/)
  })
})

describe('avanza', () => {
  it('no deja que un acuse tardío haga retroceder el estado', () => {
    // Los acuses de Meta no llegan en orden y se reentregan: sin esto, el
    // `sent` que entra después del `delivered` borraría la entrega.
    expect(avanza('delivered', 'sent')).toBe(false)
    expect(avanza('read', 'delivered')).toBe(false)
    expect(avanza('accepted', 'sent')).toBe(true)
    expect(avanza('sent', 'read')).toBe(true)
  })

  it('trata el fallo como terminal', () => {
    // Lo que no se entregó no se entrega luego, y un reentregado del
    // `sent` no puede tapar el 135000 que vino después.
    expect(avanza('read', 'failed')).toBe(true)
    expect(avanza('failed', 'delivered')).toBe(false)
    expect(avanza('failed', 'failed')).toBe(false)
  })
})
