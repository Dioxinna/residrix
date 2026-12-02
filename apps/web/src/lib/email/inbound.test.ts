import { describe, it, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import {
  verifySvixSignature,
  parseInboundEvent,
  stripQuotedReply,
  bodyFromEmail,
} from './inbound'

const SECRETO = 'whsec_' + Buffer.from('un secreto cualquiera').toString('base64')
const AHORA = Date.parse('2026-12-02T12:00:00Z')

function firmar(body: string, id: string, ts: number): string {
  const clave = Buffer.from(SECRETO.replace(/^whsec_/, ''), 'base64')
  return 'v1,' + createHmac('sha256', clave).update(`${id}.${ts}.${body}`).digest('base64')
}

describe('verifySvixSignature', () => {
  const body = '{"type":"email.received"}'
  const id = 'msg_123'
  const ts = Math.floor(AHORA / 1000)

  it('acepta una firma buena', () => {
    const ok = verifySvixSignature(
      body,
      { id, timestamp: String(ts), signature: firmar(body, id, ts) },
      SECRETO,
      AHORA,
    )
    expect(ok).toBe(true)
  })

  it('acepta cuando la cabecera trae varias firmas', () => {
    const cabecera = `v1,otracosa ${firmar(body, id, ts)}`
    expect(
      verifySvixSignature(body, { id, timestamp: String(ts), signature: cabecera }, SECRETO, AHORA),
    ).toBe(true)
  })

  it('rechaza si el cuerpo cambió un solo carácter', () => {
    const firma = firmar(body, id, ts)
    expect(
      verifySvixSignature(body + ' ', { id, timestamp: String(ts), signature: firma }, SECRETO, AHORA),
    ).toBe(false)
  })

  // Sin ventana de tiempo, una petición interceptada valdría para siempre.
  it('rechaza una firma vieja aunque sea correcta', () => {
    const viejo = ts - 3600
    expect(
      verifySvixSignature(
        body,
        { id, timestamp: String(viejo), signature: firmar(body, id, viejo) },
        SECRETO,
        AHORA,
      ),
    ).toBe(false)
  })

  it('rechaza si falta cualquier cabecera', () => {
    expect(verifySvixSignature(body, { id: null, timestamp: String(ts), signature: 'x' }, SECRETO, AHORA)).toBe(false)
    expect(verifySvixSignature(body, { id, timestamp: null, signature: 'x' }, SECRETO, AHORA)).toBe(false)
    expect(verifySvixSignature(body, { id, timestamp: String(ts), signature: null }, SECRETO, AHORA)).toBe(false)
  })
})

describe('parseInboundEvent', () => {
  it('saca lo que sirve de un correo recibido', () => {
    const out = parseInboundEvent({
      type: 'email.received',
      data: {
        email_id: 'abc',
        from: '  Vecina@Example.COM ',
        to: ['Incidencias@residrix.com'],
        subject: ' Gotera ',
        attachments: [
          { id: 'a1', content_type: 'image/jpeg' },
          { id: 'a2', content_type: 'application/pdf' },
        ],
      },
    })
    expect(out).toEqual({
      emailId: 'abc',
      from: 'vecina@example.com',
      to: ['incidencias@residrix.com'],
      subject: 'Gotera',
      // El PDF no es una foto de la avería: no se recoge.
      attachmentIds: ['a1'],
    })
  })

  it('ignora los eventos de envío, que entran por el mismo sitio', () => {
    expect(parseInboundEvent({ type: 'email.delivered', data: { email_id: 'x' } })).toBeNull()
    expect(parseInboundEvent({ type: 'email.bounced', data: { email_id: 'x' } })).toBeNull()
  })

  it('aguanta basura sin romperse', () => {
    expect(parseInboundEvent(null)).toBeNull()
    expect(parseInboundEvent('texto')).toBeNull()
    expect(parseInboundEvent({ type: 'email.received', data: {} })).toBeNull()
  })
})

describe('stripQuotedReply', () => {
  it('corta en la cita a la española', () => {
    const texto = 'Ya está arreglado, gracias.\n\nEl 2 dic 2026, Residrix escribió:\n> Hemos recibido su aviso'
    expect(stripQuotedReply(texto)).toBe('Ya está arreglado, gracias.')
  })

  it('corta en la cita a la inglesa y en el mensaje original', () => {
    expect(stripQuotedReply('Vale\n\nOn Dec 2 2026, X wrote:\nhola')).toBe('Vale')
    expect(stripQuotedReply('Vale\n\n--- Mensaje original ---\nhola')).toBe('Vale')
  })

  it('tira las líneas citadas sueltas sin cortar el mensaje', () => {
    expect(stripQuotedReply('Respondo abajo\n> tu pregunta\nSí, es en el 2ºC')).toBe(
      'Respondo abajo\nSí, es en el 2ºC',
    )
  })

  it('corta en la firma, que no describe ninguna avería', () => {
    const texto = 'se rompió la válvula\n\n-- \n-----\nJorge Delgado\nTlf: 600000000'
    expect(stripQuotedReply(texto)).toBe('se rompió la válvula')
  })

  it('no confunde un guion doble dentro del texto con una firma', () => {
    expect(stripQuotedReply('El marco -- el de madera -- está roto')).toBe(
      'El marco -- el de madera -- está roto',
    )
  })

  it('deja intacto un mensaje sin citas', () => {
    expect(stripQuotedReply('Hay una gotera en el garaje')).toBe('Hay una gotera en el garaje')
  })
})

describe('bodyFromEmail', () => {
  it('prefiere el texto plano', () => {
    expect(bodyFromEmail('Gotera', '<p>Otra cosa</p>')).toBe('Gotera')
  })

  it('desnuda el HTML cuando no hay texto', () => {
    expect(bodyFromEmail(null, '<p>Hay una <strong>gotera</strong></p><p>en el garaje</p>')).toBe(
      'Hay una gotera\n\nen el garaje',
    )
  })

  it('sin nada devuelve cadena vacía, no null', () => {
    expect(bodyFromEmail(null, null)).toBe('')
    expect(bodyFromEmail('   ', '')).toBe('')
  })
})
