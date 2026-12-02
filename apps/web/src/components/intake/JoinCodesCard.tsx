import QRCode from 'qrcode'
import { KeyRound } from 'lucide-react'
import { WHATSAPP_DISPLAY, whatsappJoinLink } from '@/lib/whatsapp/public'
import { CodeActions } from './CodeActions'

export interface CommunityCode {
  id: string
  name: string
  join_code: string
}

/**
 * El código con el que un vecino vincula su teléfono, y su QR.
 *
 * El QR no lleva el código a secas: lleva el enlace wa.me con el mensaje
 * ya escrito. Al escanearlo se abre WhatsApp con el código puesto y el
 * vecino solo le da a enviar, que es la diferencia entre que esto lo use
 * alguien y que no.
 *
 * Se genera en el servidor —un SVG en el HTML— para no cargar una
 * librería en el navegador ni depender de ningún servicio externo, que
 * además vería los códigos.
 */
export async function JoinCodesCard({ communities }: { communities: CommunityCode[] }) {
  if (communities.length === 0) return null

  const conQr = await Promise.all(
    communities.map(async (c) => ({
      ...c,
      link: whatsappJoinLink(c.join_code),
      svg: await QRCode.toString(whatsappJoinLink(c.join_code), {
        type: 'svg',
        margin: 1,
        // Nivel medio: aguanta la tinta corrida de una fotocopia sin
        // hacer el dibujo tan denso que el móvil no lo lea de lejos.
        errorCorrectionLevel: 'M',
      }),
    })),
  )

  return (
    <section className="bg-[color:var(--c-surface)] border border-[color:var(--glass-border)] rounded-xl px-6 py-5">
      <header className="flex items-center gap-2 mb-1">
        <KeyRound size={15} className="text-brand" strokeWidth={2} />
        <h2 className="text-ink text-sm font-semibold">Alta por WhatsApp</h2>
      </header>
      <p className="text-ink-soft text-xs mb-5">
        Cuelga esto en el portal. Quien escanee el QR abre WhatsApp con el código ya
        escrito y, al enviarlo, su teléfono queda asociado a su comunidad para siempre.
        El número es el <span className="text-ink tabular-nums">{WHATSAPP_DISPLAY}</span>.
      </p>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {conQr.map((c) => (
          <li
            key={c.id}
            className="flex items-center gap-4 border border-[color:var(--glass-border)] rounded-lg p-3"
          >
            <div
              className="w-24 h-24 shrink-0 rounded bg-white p-1.5 [&>svg]:w-full [&>svg]:h-full"
              // El SVG lo genera qrcode a partir de nuestro propio enlace:
              // no hay nada de fuera en esta cadena.
              dangerouslySetInnerHTML={{ __html: c.svg }}
            />
            <div className="min-w-0">
              <p className="text-ink text-sm font-medium truncate">{c.name}</p>
              <code className="inline-block mt-1 text-ink font-mono text-sm tracking-widest bg-brand/10 border border-brand/25 rounded px-2 py-0.5">
                {c.join_code}
              </code>
              <CodeActions name={c.name} code={c.join_code} link={c.link} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
