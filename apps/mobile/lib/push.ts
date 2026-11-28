import { Platform } from 'react-native'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import Constants from 'expo-constants'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { supabase } from './supabase'

const CURRENT_TOKEN_KEY = 'residrix.push.currentToken'
const LAST_STATE_KEY = 'residrix.push.lastState'

/**
 * Por qué este dispositivo no está registrado. Se guarda para poder decirlo en
 * Ajustes: hasta ahora el registro fallaba en silencio y la única pista era un
 * console.warn que nadie ve en una build de release.
 */
export type PushFailure =
  | 'simulator'      // emulador: FCM/APNs no existen ahí
  | 'denied'         // el usuario no dio permiso de notificaciones
  | 'no-project-id'  // falta extra.eas.projectId
  | 'token-error'    // exp.host/FCM rechazó la petición (p. ej. sin google-services.json)
  | 'save-error'     // el token no llegó a device_tokens

export type PushState =
  | { ok: true; token: string }
  | { ok: false; reason: PushFailure; detail?: string }

let handlerConfigured = false

function configureHandler() {
  if (handlerConfigured) return
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  })
  handlerConfigured = true
}

async function remember(state: PushState): Promise<PushState> {
  await AsyncStorage.setItem(LAST_STATE_KEY, JSON.stringify(state))
  return state
}

export async function getLastPushState(): Promise<PushState | null> {
  const raw = await AsyncStorage.getItem(LAST_STATE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as PushState
  } catch {
    return null
  }
}

export async function registerPushToken(userId: string): Promise<PushState> {
  if (!Device.isDevice) return remember({ ok: false, reason: 'simulator' })
  configureHandler()

  // En Android 13+ el canal tiene que existir antes de pedir el token, o el
  // diálogo de permiso no aparece.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: '#6366f1',
    })
  }

  const existing = await Notifications.getPermissionsAsync()
  let status = existing.status
  if (status !== 'granted') {
    const req = await Notifications.requestPermissionsAsync()
    status = req.status
  }
  if (status !== 'granted') return remember({ ok: false, reason: 'denied' })

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId

  if (!projectId) return remember({ ok: false, reason: 'no-project-id' })

  let token: string
  try {
    const result = await Notifications.getExpoPushTokenAsync({ projectId })
    token = result.data
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    console.warn('Push token request failed:', detail)
    return remember({ ok: false, reason: 'token-error', detail })
  }

  const platform: 'ios' | 'android' | 'web' =
    Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web'

  const { error } = await supabase.from('device_tokens').upsert(
    {
      user_id: userId,
      token,
      platform,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: 'token' },
  )
  if (error) {
    console.warn('Push token upsert failed:', error.message)
    return remember({ ok: false, reason: 'save-error', detail: error.message })
  }

  await AsyncStorage.setItem(CURRENT_TOKEN_KEY, token)
  return remember({ ok: true, token })
}

export async function unregisterCurrentDevice(): Promise<void> {
  const token = await AsyncStorage.getItem(CURRENT_TOKEN_KEY)
  await AsyncStorage.removeItem(LAST_STATE_KEY)
  if (!token) return
  await supabase.from('device_tokens').delete().eq('token', token)
  await AsyncStorage.removeItem(CURRENT_TOKEN_KEY)
}
