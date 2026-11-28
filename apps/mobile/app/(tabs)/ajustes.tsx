import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, Switch, ActivityIndicator, ScrollView, TouchableOpacity, Alert, Linking } from 'react-native'
import { useRouter } from 'expo-router'
import { LogOut, Trash2, BellOff, BellRing } from 'lucide-react-native'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/auth'
import { unregisterCurrentDevice, registerPushToken, getLastPushState, type PushState } from '@/lib/push'
import { AuroraBackground } from '@/components/AuroraBackground'
import { colors } from '@/constants/theme'

type PrefKey =
  | 'push_new_incidence'
  | 'push_status_change'
  | 'push_new_message'
  | 'push_new_announcement'
  | 'email_new_incidence'
  | 'email_status_change'
  | 'email_new_message'
  | 'email_new_announcement'

type Prefs = Record<PrefKey, boolean>

const DEFAULTS: Prefs = {
  push_new_incidence: true,
  push_status_change: true,
  push_new_message: true,
  push_new_announcement: true,
  email_new_incidence: true,
  email_status_change: true,
  email_new_message: false,
  email_new_announcement: true,
}

const PUSH_ROWS: { key: PrefKey; label: string }[] = [
  { key: 'push_new_incidence', label: 'Nuevas incidencias' },
  { key: 'push_status_change', label: 'Cambios de estado' },
  { key: 'push_new_message', label: 'Nuevos mensajes' },
  { key: 'push_new_announcement', label: 'Comunicados' },
]

const EMAIL_ROWS: { key: PrefKey; label: string }[] = [
  { key: 'email_new_incidence', label: 'Nuevas incidencias' },
  { key: 'email_status_change', label: 'Cambios de estado' },
  { key: 'email_new_message', label: 'Nuevos mensajes' },
  { key: 'email_new_announcement', label: 'Comunicados' },
]

export default function AjustesScreen() {
  const router = useRouter()
  const userId = useAuthStore((s) => s.user?.id)
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [pushState, setPushState] = useState<PushState | null>(null)
  const [retrying, setRetrying] = useState(false)
  const prefsRef = useRef<Prefs>(DEFAULTS)

  useEffect(() => {
    prefsRef.current = prefs
  }, [prefs])

  useEffect(() => {
    if (!userId) return
    supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setPrefs({
            push_new_incidence: data.push_new_incidence,
            push_status_change: data.push_status_change,
            push_new_message: data.push_new_message,
            push_new_announcement: data.push_new_announcement,
            email_new_incidence: data.email_new_incidence,
            email_status_change: data.email_status_change,
            email_new_message: data.email_new_message,
            email_new_announcement: data.email_new_announcement,
          })
        }
        setLoading(false)
      })
  }, [userId])

  useEffect(() => {
    getLastPushState().then(setPushState)
  }, [])

  const retryPush = useCallback(async () => {
    if (!userId) return
    setRetrying(true)
    setPushState(await registerPushToken(userId))
    setRetrying(false)
  }, [userId])

  const toggle = useCallback(
    async (key: PrefKey) => {
      if (!userId) return
      const previous = prefsRef.current
      const next = { ...previous, [key]: !previous[key] }
      setPrefs(next)
      const { error } = await supabase
        .from('notification_preferences')
        .upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() })
      if (error) {
        setPrefs(previous)
        Alert.alert('Error', 'No se pudo guardar la preferencia')
      }
    },
    [userId],
  )

  const logout = useCallback(async () => {
    await unregisterCurrentDevice().catch(() => {})
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }, [router])

  // Borrado de cuenta: obligatorio para publicar en la App Store (5.1.1(v)).
  // Aquí la barrera es la doble confirmación destructiva; la palabra escrita
  // que pide la API es la barrera equivalente en web.
  const deleteAccount = useCallback(async () => {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL
    if (!apiUrl) {
      Alert.alert('Error de configuración', 'Falta EXPO_PUBLIC_API_URL')
      return
    }

    setDeleting(true)
    const { data: { session } } = await supabase.auth.getSession()

    const res = await fetch(`${apiUrl}/api/auth/delete-account`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session?.access_token ?? ''}`,
      },
      body: JSON.stringify({ confirmation: 'ELIMINAR' }),
    }).catch(() => null)

    if (!res?.ok) {
      const message = res ? (await res.json().catch(() => null))?.error : null
      setDeleting(false)
      Alert.alert('No se pudo eliminar', message ?? 'Inténtalo de nuevo más tarde.')
      return
    }

    await unregisterCurrentDevice().catch(() => {})
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }, [router])

  const confirmDelete = useCallback(() => {
    Alert.alert(
      'Eliminar mi cuenta',
      'Se borran tu perfil, tus datos de acceso y tus preferencias de aviso. Las incidencias y mensajes que escribiste se quedan en el historial de la comunidad, pero sin tu nombre.\n\nNo se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () =>
            Alert.alert('¿Seguro?', 'Perderás el acceso a tu comunidad y necesitarás un código de invitación nuevo para volver a entrar.', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Sí, eliminar mi cuenta', style: 'destructive', onPress: deleteAccount },
            ]),
        },
      ],
    )
  }, [deleteAccount])

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <AuroraBackground />
        <ActivityIndicator color={colors.brand} />
      </View>
    )
  }

  return (
    <View className="flex-1">
      <AuroraBackground />
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 110 }}>
        <View className="pt-16 px-5 pb-4">
          <Text className="text-ink text-2xl font-bold">Ajustes</Text>
        </View>

      <Section title="Notificaciones push">
        <PushStatus state={pushState} retrying={retrying} onRetry={retryPush} />
        {PUSH_ROWS.map((row) => (
          <Row
            key={row.key}
            label={row.label}
            value={prefs[row.key]}
            onChange={() => toggle(row.key)}
          />
        ))}
      </Section>

      <Section title="Correo electrónico">
        {EMAIL_ROWS.map((row) => (
          <Row
            key={row.key}
            label={row.label}
            value={prefs[row.key]}
            onChange={() => toggle(row.key)}
          />
        ))}
      </Section>

        <View className="px-5 pt-8">
          <TouchableOpacity
            className="bg-surface border border-red-500/30 rounded-2xl py-4 flex-row items-center justify-center gap-2"
            onPress={logout}
            activeOpacity={0.8}
          >
            <LogOut color="#dc2626" size={16} strokeWidth={2} />
            <Text className="text-red-600 font-semibold">Cerrar sesión</Text>
          </TouchableOpacity>

          <View className="mt-8 flex-row items-center justify-center gap-4">
            <TouchableOpacity onPress={() => Linking.openURL('https://residrix.com/legal/privacidad')}>
              <Text className="text-ink-soft text-xs underline">Privacidad</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => Linking.openURL('https://residrix.com/legal/terminos')}>
              <Text className="text-ink-soft text-xs underline">Condiciones de uso</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            className="mt-3 py-4 flex-row items-center justify-center gap-2"
            onPress={confirmDelete}
            disabled={deleting}
            activeOpacity={0.8}
            style={{ opacity: deleting ? 0.5 : 1 }}
          >
            {deleting
              ? <ActivityIndicator color="#dc2626" size="small" />
              : <Trash2 color="#dc2626" size={15} strokeWidth={2} />}
            <Text className="text-red-600 text-sm">
              {deleting ? 'Eliminando cuenta…' : 'Eliminar mi cuenta'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  )
}

// El motivo de que un dispositivo no reciba avisos casi nunca es el usuario:
// falta configuración de FCM/APNs, o se denegó el permiso. Decirlo aquí evita
// que los interruptores de abajo parezcan activos cuando no llega nada.
const PUSH_MESSAGE: Record<string, string> = {
  simulator: 'Los avisos solo llegan a un teléfono real, no al emulador.',
  denied: 'Has desactivado los avisos de Residrix en el teléfono.',
  'no-project-id': 'Esta versión de la app no puede registrar el dispositivo.',
  'token-error': 'No se pudo registrar este dispositivo para recibir avisos.',
  'save-error': 'El dispositivo se registró en el teléfono pero no se guardó.',
}

function PushStatus({
  state, retrying, onRetry,
}: { state: PushState | null; retrying: boolean; onRetry: () => void }) {
  if (!state) return null

  if (state.ok) {
    return (
      <View className="flex-row items-center gap-2 px-4 py-3 border-b border-glassline">
        <BellRing color={colors.emerald} size={15} strokeWidth={2} />
        <Text className="text-ink-soft text-xs flex-1">Este dispositivo recibe avisos.</Text>
      </View>
    )
  }

  return (
    <View className="px-4 py-3 border-b border-glassline">
      <View className="flex-row items-center gap-2">
        <BellOff color="#dc2626" size={15} strokeWidth={2} />
        <Text className="text-ink-soft text-xs flex-1">{PUSH_MESSAGE[state.reason]}</Text>
      </View>
      {state.reason !== 'simulator' && (
        <TouchableOpacity
          className="mt-2 flex-row items-center gap-2"
          onPress={state.reason === 'denied' ? () => Linking.openSettings() : onRetry}
          disabled={retrying}
          activeOpacity={0.8}
        >
          {retrying && <ActivityIndicator color={colors.brand} size="small" />}
          <Text className="text-brand text-xs font-semibold">
            {state.reason === 'denied' ? 'Abrir ajustes del teléfono' : retrying ? 'Reintentando…' : 'Reintentar'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="px-5 mt-6">
      <Text className="text-ink-soft text-xs uppercase tracking-wide mb-2 px-1">{title}</Text>
      <View className="bg-surface rounded-xl overflow-hidden">{children}</View>
    </View>
  )
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: () => void }) {
  return (
    <View className="flex-row items-center justify-between px-4 py-3 border-b border-glassline last:border-b-0">
      <Text className="text-ink text-base flex-1">{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: '#7c3aed', false: '#3f3f46' }}
        thumbColor="#fff"
      />
    </View>
  )
}
