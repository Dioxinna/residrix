import '../global.css'
import { useEffect, useRef } from 'react'
import { Stack, useRouter, useRootNavigationState } from 'expo-router'
import * as Notifications from 'expo-notifications'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/auth'
import { registerPushToken } from '@/lib/push'

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession)
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session as Session | null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: unknown, session: Session | null) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [setSession])

  useEffect(() => {
    if (!userId) return
    registerPushToken(userId).catch((err) => {
      console.warn('Push token registration failed:', err)
    })
  }, [userId])

  useNotificationNavigation()

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="incidencias/nueva" options={{ headerShown: true, title: 'Nueva incidencia', headerBackTitle: 'Atrás' }} />
      <Stack.Screen name="incidencias/[id]" options={{ headerShown: true, title: 'Incidencia', headerBackTitle: 'Atrás' }} />
    </Stack>
  )
}

/**
 * Lleva a la pantalla del aviso al pulsarlo. El servidor manda la ruta en
 * `data.path`; aquí solo se comprueba que sea una ruta nuestra antes de
 * navegar, porque el contenido del aviso llega de fuera.
 */
function useNotificationNavigation() {
  const router = useRouter()
  const userId = useAuthStore((s) => s.user?.id)
  // La respuesta de arranque en frío se entrega una sola vez, pero el hook la
  // devuelve en cada render mientras no llegue otra: sin esto se navegaría de
  // nuevo cada vez que cambia la sesión.
  const handled = useRef<string | null>(null)
  const response = Notifications.useLastNotificationResponse()
  // En arranque en frío la respuesta llega antes de que exista el navegador,
  // y un push entonces se pierde sin más.
  const navigationReady = useRootNavigationState()?.key != null

  useEffect(() => {
    if (!response || !userId || !navigationReady) return

    const id = response.notification.request.identifier
    if (handled.current === id) return

    const path = response.notification.request.content.data?.path
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return

    handled.current = id
    router.push(path as never)
  }, [response, userId, navigationReady, router])
}
