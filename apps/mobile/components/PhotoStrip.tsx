import { useState } from 'react'
import { View, Text, Image, Modal, Pressable, TouchableOpacity, useWindowDimensions } from 'react-native'
import { X, ChevronLeft, ChevronRight } from 'lucide-react-native'
import { colors } from '@/constants/theme'

interface Props {
  urls: string[]
}

export function PhotoStrip({ urls }: Props) {
  const [openAt, setOpenAt] = useState<number | null>(null)
  const { width, height } = useWindowDimensions()

  if (urls.length === 0) return null

  function move(delta: number) {
    setOpenAt((at) => (at === null ? at : (at + delta + urls.length) % urls.length))
  }

  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        {urls.map((url, index) => (
          <TouchableOpacity
            key={url}
            onPress={() => setOpenAt(index)}
            activeOpacity={0.8}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Ampliar foto ${index + 1} de ${urls.length}`}
          >
            <Image
              source={{ uri: url }}
              style={{ width: 96, height: 96, borderRadius: 12, backgroundColor: colors.base2 }}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ))}
      </View>

      <Modal
        visible={openAt !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setOpenAt(null)}
      >
        <Pressable
          onPress={() => setOpenAt(null)}
          style={{ flex: 1, backgroundColor: 'rgba(10,10,20,0.94)', justifyContent: 'center' }}
        >
          {openAt !== null && (
            <Image
              source={{ uri: urls[openAt] }}
              style={{ width, height: height * 0.7 }}
              resizeMode="contain"
            />
          )}
        </Pressable>

        <TouchableOpacity
          onPress={() => setOpenAt(null)}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la foto"
          style={{ position: 'absolute', top: 48, right: 20, padding: 10 }}
        >
          <X color="white" size={26} />
        </TouchableOpacity>

        {urls.length > 1 && openAt !== null && (
          <>
            <TouchableOpacity
              onPress={() => move(-1)}
              accessibilityRole="button"
              accessibilityLabel="Foto anterior"
              style={{ position: 'absolute', left: 12, top: height / 2 - 24, padding: 12 }}
            >
              <ChevronLeft color="white" size={30} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => move(1)}
              accessibilityRole="button"
              accessibilityLabel="Foto siguiente"
              style={{ position: 'absolute', right: 12, top: height / 2 - 24, padding: 12 }}
            >
              <ChevronRight color="white" size={30} />
            </TouchableOpacity>
            <View style={{ position: 'absolute', bottom: 48, left: 0, right: 0, alignItems: 'center' }}>
              <Text style={{ color: 'white', fontSize: 13 }}>{openAt + 1} de {urls.length}</Text>
            </View>
          </>
        )}
      </Modal>
    </>
  )
}
