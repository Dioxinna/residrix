import { redirect } from 'next/navigation'

/**
 * «Vecinos» no enseñaba vecinos: era el formulario para mandar códigos de
 * invitación, y ahora vive dentro de Comunidades, junto a los códigos y los
 * QR que hacen el mismo trabajo con menos fricción.
 */
export const metadata = { title: 'Vecinos · Residrix' }

export default function VecinosPage() {
  redirect('/comunidades')
}
