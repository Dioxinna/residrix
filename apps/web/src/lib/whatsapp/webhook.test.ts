import { describe, it, expect } from 'vitest'
import { createHmac } from 'node:crypto'
import { verifyMetaSignature, parseIncomingMessages } from './webhook'
import { normalizePhone } from './client'

const SECRET = 'un-app-secret-cualquiera'

function firmar(body: string, secret = SECRET): string {
  return `sha256=${createHmac('sha256', secret).update(body, 'utf8').digest('hex')}`
}

describe('normalizePhone', () => {
  it('deja solo dígitos', () => {
    expect(normalizePhone('+34 600 11 22 33')).toBe('34600112233')
    expect(normalizePhone('34600112233')).toBe('34600112233')
    expect(normalizePhone('(+34) 600-112-233')).toBe('34600112233')
  })

  it('iguala las formas que llegan por canales distintos', () => {
    // El canal se da de alta a mano desde la bandeja, y Meta manda wa_id
    // sin «+». Si no coincidieran, cada mensaje abriría una incidencia nueva.
    expect(normalizePhone('+34600112233')).toBe(normalizePhone('34600112233'))
  })
})

describe('verifyMetaSignature', () => {
  const body = '{"object":"whatsapp_business_account"}'

  it('acepta una firma correcta', () => {
    expect(verifyMetaSignature(body, firmar(body), SECRET)).toBe(true)
  })

  it('rechaza un cuerpo alterado', () => {
    expect(verifyMetaSignature('{"object":"otra cosa"}', firmar(body), SECRET)).toBe(false)
  })

  it('rechaza otro secreto', () => {
    expect(verifyMetaSignature(body, firmar(body, 'secreto-equivocado'), SECRET)).toBe(false)
  })

  it('rechaza cabecera ausente o sin prefijo', () => {
    expect(verifyMetaSignature(body, null, SECRET)).toBe(false)
    expect(verifyMetaSignature(body, 'abc123', SECRET)).toBe(false)
    expect(verifyMetaSignature(body, 'sha1=abc123', SECRET)).toBe(false)
  })

  it('rechaza una firma de otra longitud sin reventar', () => {
    expect(verifyMetaSignature(body, 'sha256=corta', SECRET)).toBe(false)
  })
})

describe('parseIncomingMessages', () => {
  function sobre(messages: unknown[], contacts: unknown[] = []) {
    return {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { display_phone_number: '+34 900 000 000' },
                contacts,
                messages,
              },
            },
          ],
        },
      ],
    }
  }

  it('saca un mensaje de texto con su remitente', () => {
    const out = parseIncomingMessages(
      sobre(
        [{ id: 'wamid.1', from: '34600112233', type: 'text', text: { body: 'Hay una gotera' } }],
        [{ wa_id: '34600112233', profile: { name: 'Juana' } }],
      ),
    )
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({
      externalId: 'wamid.1',
      from: '34600112233',
      to: '34900000000',
      body: 'Hay una gotera',
      senderName: 'Juana',
      mediaIds: [],
    })
  })

  it('usa el pie de foto como cuerpo y recoge el adjunto', () => {
    const out = parseIncomingMessages(
      sobre([
        { id: 'wamid.2', from: '34600112233', type: 'image', image: { id: 'media-9', caption: 'Así está' } },
      ]),
    )
    expect(out[0].body).toBe('Así está')
    expect(out[0].mediaIds).toEqual(['media-9'])
  })

  it('deja el cuerpo vacío en una foto sin pie, sin perder el adjunto', () => {
    const out = parseIncomingMessages(
      sobre([{ id: 'wamid.3', from: '34600112233', type: 'image', image: { id: 'media-10' } }]),
    )
    expect(out[0].body).toBe('')
    expect(out[0].mediaIds).toEqual(['media-10'])
  })

  it('recoge el botón pulsado y usa su título como cuerpo', () => {
    const out = parseIncomingMessages(
      sobre([
        {
          id: 'wamid.4',
          from: '34600112233',
          type: 'interactive',
          interactive: {
            type: 'button_reply',
            button_reply: { id: 'intake_nueva', title: 'Es algo nuevo' },
          },
        },
      ]),
    )
    expect(out[0]).toMatchObject({ buttonId: 'intake_nueva', body: 'Es algo nuevo' })
  })

  it('recoge la nota de voz aparte de las fotos', () => {
    const out = parseIncomingMessages(
      sobre([{ id: 'wamid.6', from: '34600112233', type: 'audio', audio: { id: 'audio-3', voice: true } }]),
    )
    expect(out[0].audioIds).toEqual(['audio-3'])
    expect(out[0].mediaIds).toEqual([])
    // El cuerpo lo rellena la transcripción, no el parser.
    expect(out[0].body).toBe('')
  })

  it('un mensaje normal no trae botón', () => {
    const out = parseIncomingMessages(
      sobre([{ id: 'wamid.5', from: '34600112233', type: 'text', text: { body: 'Hola' } }]),
    )
    expect(out[0].buttonId).toBeNull()
  })

  it('aplana varias entradas y varios mensajes por entrega', () => {
    const payload = {
      entry: [
        {
          changes: [
            {
              value: {
                metadata: { display_phone_number: '34900000000' },
                messages: [
                  { id: 'a', from: '34600000001', type: 'text', text: { body: 'uno' } },
                  { id: 'b', from: '34600000002', type: 'text', text: { body: 'dos' } },
                ],
              },
            },
          ],
        },
        {
          changes: [
            {
              value: {
                metadata: { display_phone_number: '34900000000' },
                messages: [{ id: 'c', from: '34600000003', type: 'text', text: { body: 'tres' } }],
              },
            },
          ],
        },
      ],
    }
    expect(parseIncomingMessages(payload).map((m) => m.externalId)).toEqual(['a', 'b', 'c'])
  })

  it('ignora los avisos de estado, que no traen mensajes', () => {
    const estado = {
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: { metadata: {}, statuses: [{ id: 'wamid.1', status: 'delivered' }] },
            },
          ],
        },
      ],
    }
    expect(parseIncomingMessages(estado)).toEqual([])
  })

  it('no revienta con un payload vacío o inesperado', () => {
    expect(parseIncomingMessages({})).toEqual([])
    expect(parseIncomingMessages(null)).toEqual([])
    expect(parseIncomingMessages({ entry: [{}] })).toEqual([])
  })

  it('descarta mensajes sin id o sin remitente', () => {
    const out = parseIncomingMessages(
      sobre([
        { from: '34600112233', type: 'text', text: { body: 'sin id' } },
        { id: 'wamid.4', type: 'text', text: { body: 'sin remitente' } },
      ]),
    )
    expect(out).toEqual([])
  })
})
