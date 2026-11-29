import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, Image, KeyboardAvoidingView, Platform, Linking,
} from 'react-native'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/auth'
import { Camera } from 'lucide-react-native'
import { AuroraBackground } from '@/components/AuroraBackground'
import { colors } from '@/constants/theme'

// Sin recorte: la foto es una prueba de lo que pasa, no una ilustración, y
// el editor solo añadía un paso que todo el mundo se saltaba.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: 'images',
  quality: 0.7,
}

/**
 * Hasta Android 9 (API 28) la cámara de expo-image-picker exige permiso de
 * almacenamiento además del de cámara, y `getCameraPermissionsAsync()` solo
 * informa del segundo: con el de almacenamiento denegado, el fallo llega sin
 * nada que lo explique. Desde Android 10 solo cuenta el de cámara.
 */
const CAMERA_NEEDS_STORAGE =
  Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version <= 28

// Un fallo del selector dejaba la pantalla igual que si no hubieras pulsado,
// porque la promesa se rechazaba sin que nadie la escuchara.
function reportPickerError(message: string, err: unknown, extra?: string) {
  const detail = err instanceof Error ? err.message : String(err)
  console.warn(message, detail, extra)
  Alert.alert('No se pudo adjuntar', [message, detail, extra].filter(Boolean).join('\n\n'))
}

const CATEGORIES = [
  { value: 'plumbing',     label: 'Fontanería' },
  { value: 'electricity',  label: 'Electricidad' },
  { value: 'cleaning',     label: 'Limpieza' },
  { value: 'elevator',     label: 'Ascensor' },
  { value: 'structure',    label: 'Estructura' },
  { value: 'access',       label: 'Acceso' },
  { value: 'noise',        label: 'Ruido' },
  { value: 'other',        label: 'Otros' },
] as const

type Category = typeof CATEGORIES[number]['value']

export default function NuevaIncidenciaScreen() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<Category>('other')
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Abrir la galería no necesita permiso: el selector del sistema devuelve
  // solo lo que el usuario elige. Pedirlo era además un callejón sin salida,
  // porque requestMediaLibraryPermissionsAsync() pide lectura Y escritura, y
  // el manifiesto bloquea WRITE_EXTERNAL_STORAGE.
  async function pickFromLibrary() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS)
      if (!result.canceled) setPhotoUri(result.assets[0].uri)
    } catch (err) {
      reportPickerError('No se pudo abrir la galería.', err)
    }
  }

  /**
   * `launchCameraAsync` pide el permiso de cámara por su cuenta. Pedirlo
   * también desde aquí lanzaba dos peticiones seguidas, y en Android la
   * segunda se encola y se resuelve como denegada aunque acabes de aceptar:
   * de ahí el «user rejected permissions» con el permiso ya concedido. Así
   * que aquí solo se *consulta* el estado, para poder mandar a los ajustes
   * cuando Android ya no va a volver a preguntar.
   */
  async function takePhoto() {
    const permission = await ImagePicker.getCameraPermissionsAsync()

    if (!permission.granted && !permission.canAskAgain) {
      Alert.alert(
        'Permiso necesario',
        'Has denegado el acceso a la cámara. Puedes activarlo en los ajustes del teléfono.',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
        ],
      )
      return
    }

    try {
      const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
      if (!result.canceled) setPhotoUri(result.assets[0].uri)
    } catch (err) {
      // El estado del permiso después del fallo distingue las dos causas que
      // dan el mismo «user rejected permissions»: que el usuario lo haya
      // denegado, o que Android lo niegue de plano porque CAMERA no está
      // declarado en el manifiesto y entonces ni pregunta.
      const after = await ImagePicker.getCameraPermissionsAsync().catch(() => null)
      const pistas = [
        after
          ? `permiso de cámara: ${after.status}, puede volver a pedirse: ${after.canAskAgain}`
          : 'permiso de cámara: no se pudo consultar',
        `Android API ${Platform.Version}`,
      ]
      if (CAMERA_NEEDS_STORAGE && after?.granted) {
        // La cámara está concedida y aun así ha fallado: en estas versiones el
        // que falta es el de almacenamiento, y no hay forma de consultarlo sin
        // pedirlo, así que al menos se dice.
        pistas.push('En esta versión de Android la cámara necesita además permiso de acceso a archivos.')
      }
      reportPickerError('No se pudo abrir la cámara.', err, pistas.join('\n'))
    }
  }

  function pickPhoto() {
    Alert.alert('Adjuntar foto', '¿De dónde quieres sacarla?', [
      { text: 'Hacer una foto', onPress: () => { takePhoto().catch((e) => reportPickerError('No se pudo abrir la cámara.', e)) } },
      { text: 'Elegir de la galería', onPress: () => { pickFromLibrary().catch((e) => reportPickerError('No se pudo abrir la galería.', e)) } },
      { text: 'Cancelar', style: 'cancel' },
    ])
  }

  // El contador de caracteres ya comunica el mínimo, así que el CTA se
  // atenúa hasta que el formulario es válido (mismo patrón que onboarding).
  const canSubmit = title.trim().length > 0 && description.trim().length >= 20

  async function handleSubmit() {
    if (!title.trim()) { Alert.alert('Error', 'El título es obligatorio'); return }
    if (description.trim().length < 20) { Alert.alert('Error', 'La descripción debe tener al menos 20 caracteres'); return }
    if (!user) return

    setSubmitting(true)

    const { data: profile } = await supabase
      .from('profiles').select('community_id').eq('id', user.id).single()

    if (!profile?.community_id) {
      setSubmitting(false)
      Alert.alert('Sin comunidad', 'No estás asociado a ninguna comunidad. Usa un código de invitación.')
      return
    }

    let photoUrl: string | undefined

    if (photoUri) {
      const ext = photoUri.split('.').pop() ?? 'jpg'
      const fileName = `${user.id}/${Date.now()}.${ext}`
      const formData = new FormData()
      formData.append('file', { uri: photoUri, type: `image/${ext}`, name: fileName } as unknown as Blob)
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('incidence-photos')
        .upload(fileName, formData, { contentType: `image/${ext}` })
      if (uploadError || !uploadData) {
        // La foto es opcional, pero callarse el fallo dejaba la incidencia sin
        // ella sin que nadie se enterara.
        Alert.alert('No se pudo subir la foto', 'La incidencia se envía sin la imagen.')
      } else {
        // El bucket es privado: se guarda la ruta y se firma al mostrarla.
        photoUrl = uploadData.path
      }
    }

    const { data: incidence, error } = await supabase
      .from('incidences')
      .insert({
        community_id: profile.community_id,
        reported_by: user.id,
        title: title.trim(),
        description: description.trim(),
        category,
        photo_url: photoUrl,
      })
      .select('id')
      .single()

    if (error || !incidence) {
      setSubmitting(false)
      Alert.alert('Error', 'No se pudo crear la incidencia. Inténtalo de nuevo.')
      return
    }

    // Clasificación IA en background (no bloqueamos al usuario)
    const apiUrl = process.env.EXPO_PUBLIC_API_URL
    if (apiUrl) {
      fetch(`${apiUrl}/api/ai/classify-incidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incidenceId: incidence.id, description: description.trim() }),
      }).catch(() => null)
    }

    setSubmitting(false)
    Alert.alert('¡Enviada!', 'Tu incidencia ha sido registrada. El administrador la revisará pronto.', [
      { text: 'Ver incidencia', onPress: () => router.replace(`/incidencias/${incidence.id}`) },
      { text: 'Volver', onPress: () => router.back() },
    ])
  }

  return (
    <View className="flex-1">
      <AuroraBackground />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
      <ScrollView contentContainerClassName="px-5 py-6" keyboardShouldPersistTaps="handled">
        <View className="mb-5">
          <Text className="text-ink-soft text-sm font-medium mb-2">Título *</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Ej: Gotera en el techo del portal"
            placeholderTextColor={colors.placeholder}
            className="bg-surface border border-glassline rounded-xl px-4 py-3.5 text-ink text-sm"
          />
        </View>

        <View className="mb-5">
          <Text className="text-ink-soft text-sm font-medium mb-2">Descripción * <Text className="text-ink-faint font-normal">(mín. 20 caracteres)</Text></Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Describe la incidencia con el mayor detalle posible..."
            placeholderTextColor={colors.placeholder}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            className="bg-surface border border-glassline rounded-xl px-4 py-3.5 text-ink text-sm"
            style={{ minHeight: 120 }}
          />
          <Text className={`text-xs mt-1 text-right ${description.length >= 20 ? 'text-green-500' : 'text-ink-faint'}`}>
            {description.length} caracteres
          </Text>
        </View>

        <View className="mb-5">
          <Text className="text-ink-soft text-sm font-medium mb-2">Categoría</Text>
          <View className="flex-row flex-wrap gap-2">
            {CATEGORIES.map(({ value, label }) => (
              <TouchableOpacity
                key={value}
                onPress={() => setCategory(value)}
                className={`px-3 py-2 rounded-xl border ${category === value ? 'bg-brand border-brand' : 'bg-surface border-glassline'}`}
              >
                <Text className={`text-sm font-medium ${category === value ? 'text-white' : 'text-ink-soft'}`}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View className="mb-8">
          <Text className="text-ink-soft text-sm font-medium mb-2">Foto <Text className="text-ink-faint font-normal">(opcional)</Text></Text>
          {photoUri ? (
            <View className="relative">
              <Image source={{ uri: photoUri }} className="w-full h-48 rounded-xl" resizeMode="cover" />
              <TouchableOpacity
                onPress={() => setPhotoUri(null)}
                className="absolute top-2 right-2 bg-base/60 rounded-full w-8 h-8 items-center justify-center"
              >
                <Text className="text-ink text-sm">✕</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={pickPhoto}
              className="bg-surface border border-dashed border-glassline rounded-xl h-32 items-center justify-center gap-2"
            >
              <Camera size={28} strokeWidth={1.5} color={colors.inkFaint} />
              <Text className="text-ink-faint text-sm">Adjuntar foto</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting || !canSubmit}
          activeOpacity={0.85}
          className="bg-brand rounded-xl py-4 items-center"
          style={{ opacity: submitting || !canSubmit ? 0.5 : 1 }}
        >
          {submitting
            ? <ActivityIndicator color="white" />
            : <Text className="text-white font-semibold text-base">Enviar incidencia</Text>
          }
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}
