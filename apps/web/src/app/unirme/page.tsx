import type { Metadata } from 'next'
import Image from 'next/image'
import { JoinForm } from './_components/JoinForm'

export const metadata: Metadata = {
  title: 'Únete a tu comunidad | Residrix',
  description:
    'Crea tu cuenta de vecino con el código de invitación que te ha enviado tu administrador de fincas.',
}

export default async function UnirmePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[] }>
}) {
  const { code } = await searchParams
  const rawCode = Array.isArray(code) ? code[0] : code
  const initialCode = (rawCode ?? '').trim().toUpperCase().slice(0, 8)

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image
            src="/brand/logo.png"
            alt="Residrix"
            width={220}
            height={220}
            priority
            className="mx-auto h-28 w-auto object-contain mb-2"
          />
          <p className="text-ink-soft text-sm">Únete a tu comunidad</p>
        </div>

        <JoinForm initialCode={initialCode} />
      </div>
    </div>
  )
}
