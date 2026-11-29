'use client'

import { useTheme } from 'next-themes'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      aria-label={isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={cn(
        'glass inline-flex items-center justify-center w-9 h-9 rounded-full text-ink-soft hover:text-ink lift hover:-translate-y-0.5',
        className,
      )}
    >
      {/* Los dos iconos van siempre en el HTML y el tema decide cuál se ve.
          Así el servidor y el cliente pintan lo mismo sin esperar a montar. */}
      <Sun size={16} strokeWidth={1.75} className="hidden dark:block" />
      <Moon size={16} strokeWidth={1.75} className="dark:hidden" />
    </button>
  )
}
