import { Heading, Text } from '@react-email/components'
import { Layout } from './Layout'

export interface WorkOrderEmailProps {
  providerName: string
  /** «#1041», o «sin número» si la incidencia no tiene referencia. */
  reference: string
  categoria: string
  /** El parte ya compuesto por buildWorkOrder: una sola fuente de verdad. */
  cuerpo: string
}

/**
 * El parte de trabajo. Deliberadamente seco: el proveedor lo imprime o lo
 * reenvía al operario, así que el cuerpo va en monoespaciado y tal cual, sin
 * botones ni enlaces a la plataforma — no tiene cuenta y no la va a abrir.
 */
export function WorkOrderEmail({ providerName, reference, categoria, cuerpo }: WorkOrderEmailProps) {
  return (
    <Layout
      preview={`Parte de trabajo ${reference} · ${categoria}`}
      footer="Este correo lo envía la administración de la finca a través de Residrix. Si crees que no te corresponde, responde y te lo confirmamos."
    >
      <Heading style={h1}>Parte de trabajo {reference}</Heading>
      <Text style={p}>Hola {providerName},</Text>
      <Text style={pre}>{cuerpo}</Text>
    </Layout>
  )
}

const h1 = { fontSize: '20px', fontWeight: '600', color: '#18181b', margin: '0 0 16px' }
const p = { fontSize: '14px', color: '#3f3f46', lineHeight: '22px', margin: '0 0 12px' }
const pre = {
  fontSize: '13px',
  color: '#18181b',
  lineHeight: '20px',
  backgroundColor: '#f4f4f5',
  border: '1px solid #e4e4e7',
  padding: '16px',
  borderRadius: '6px',
  margin: '8px 0 0',
  whiteSpace: 'pre-wrap' as const,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
}
