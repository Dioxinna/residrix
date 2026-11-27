import { Button, Heading, Text } from '@react-email/components'
import { Layout } from './Layout'

export interface InviteCodeEmailProps {
  recipientName: string
  communityName: string
  unitNumber: string
  code: string
  expiresAt: string
}

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'https://residrix.com'
}

export function InviteCodeEmail({
  recipientName,
  communityName,
  unitNumber,
  code,
  expiresAt,
}: InviteCodeEmailProps) {
  const joinUrl = `${appUrl()}/unirme?code=${encodeURIComponent(code)}`

  return (
    <Layout preview={`Tu código de acceso a ${communityName}`}>
      <Heading style={h1}>Bienvenido a Residrix</Heading>
      <Text style={p}>Hola {recipientName},</Text>
      <Text style={p}>
        Has sido invitado a unirte a la comunidad <strong>{communityName}</strong>
        {' '}(piso {unitNumber}). Crea tu cuenta desde el siguiente enlace, ya lleva
        tu código incluido:
      </Text>
      <Button href={joinUrl} style={button}>
        Crear mi cuenta
      </Button>
      <Text style={p}>
        Si prefieres introducirlo a mano, entra en{' '}
        <a href={joinUrl} style={link}>
          {appUrl()}/unirme
        </a>{' '}
        y escribe este código:
      </Text>
      <Text style={codeBox}>{code}</Text>
      <Text style={p}>
        Este código caduca el {expiresAt}. Si tienes dudas, contacta con el
        administrador de tu comunidad.
      </Text>
    </Layout>
  )
}

const h1 = { fontSize: '20px', fontWeight: '600', color: '#18181b', margin: '0 0 16px' }
const p = { fontSize: '14px', color: '#3f3f46', lineHeight: '22px', margin: '0 0 12px' }
const link = { color: '#6366f1', textDecoration: 'underline' }
const button = {
  backgroundColor: '#6366f1',
  color: '#ffffff',
  padding: '10px 20px',
  borderRadius: '6px',
  fontSize: '14px',
  fontWeight: '600',
  textDecoration: 'none',
  display: 'inline-block',
  margin: '0 0 20px',
}
const codeBox = {
  fontSize: '28px',
  fontWeight: '700',
  letterSpacing: '4px',
  textAlign: 'center' as const,
  color: '#18181b',
  backgroundColor: '#f4f4f5',
  padding: '20px',
  borderRadius: '8px',
  margin: '12px 0 24px',
  fontFamily: 'monospace',
}
