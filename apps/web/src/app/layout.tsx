import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { Providers } from './providers'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

const display = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
})

export const metadata: Metadata = {
  title: 'Residrix',
  description: 'Gestión de comunidades de propietarios para administradores de fincas y vecinos',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" suppressHydrationWarning className={`${inter.variable} ${display.variable} h-full antialiased`}>
      <body className="min-h-full bg-base text-ink">
        <div className="aurora" aria-hidden />
        <div className="aurora-cyan" aria-hidden />
        <div className="noise" aria-hidden />
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  )
}
