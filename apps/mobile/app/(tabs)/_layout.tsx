import { Tabs } from 'expo-router'
import { Platform, StyleSheet, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { House, TriangleAlert, FileText, Settings } from 'lucide-react-native'
import { colors } from '@/constants/theme'

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.glassline,
          backgroundColor: 'transparent',
          elevation: 0,
        },
        // En Android el desenfoque de expo-blur apenas se aplica, así que la
        // barra se veía transparente y el contenido pasaba por debajo.
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            // El velo va encima del desenfoque: debajo, el propio desenfoque
            // lo muestrearía y quedaría un color plano.
            <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill}>
              <View style={[StyleSheet.absoluteFill, styles.tintIOS]} />
            </BlurView>
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.tintAndroid]} />
          ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, size }) => <House color={color} size={size} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="mis-incidencias"
        options={{
          title: 'Incidencias',
          tabBarIcon: ({ color, size }) => <TriangleAlert color={color} size={size} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="documentos"
        options={{
          title: 'Documentos',
          tabBarIcon: ({ color, size }) => <FileText color={color} size={size} strokeWidth={1.75} />,
        }}
      />
      <Tabs.Screen
        name="ajustes"
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, size }) => <Settings color={color} size={size} strokeWidth={1.75} />,
        }}
      />
    </Tabs>
  )
}

const styles = StyleSheet.create({
  // Sobre el desenfoque basta un velo suave.
  tintIOS: { backgroundColor: 'rgba(246,247,254,0.55)' },
  // Sin desenfoque hace falta casi toda la opacidad para que el contenido
  // no se lea a través de la barra.
  tintAndroid: { backgroundColor: 'rgba(246,247,254,0.96)' },
})
