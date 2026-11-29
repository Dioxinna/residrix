const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins')

const PERMISSION = 'android.permission.WRITE_EXTERNAL_STORAGE'

// Hasta Android 9 (API 28), expo-image-picker exige WRITE_EXTERNAL_STORAGE
// además de CAMERA para hacer una foto: si falta, rechaza la llamada con
// «user rejected permissions» por más que aceptes el diálogo de la cámara.
// Desde Android 10 el permiso no hace nada (almacenamiento con ámbito).
//
// Así que en vez de bloquearlo, se declara con tope: lo piden las versiones
// que lo necesitan y nadie más. Es también lo que Google Play espera para no
// tratarlo como acceso amplio al almacenamiento.
const MAX_SDK_VERSION = '28'

module.exports = function withScopedWriteStorage(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = AndroidConfig.Manifest.ensureToolsAvailable(config.modResults)

    if (!Array.isArray(manifest.manifest['uses-permission'])) {
      manifest.manifest['uses-permission'] = []
    }
    const permissions = manifest.manifest['uses-permission']

    let entry = permissions.find((p) => p.$?.['android:name'] === PERMISSION)
    if (!entry) {
      entry = { $: {} }
      permissions.push(entry)
    }

    // El manifiesto de expo-image-picker lo declara sin tope. Sin
    // `tools:replace`, la fusión se queda con el suyo y el tope no se aplica.
    entry.$ = {
      'android:name': PERMISSION,
      'android:maxSdkVersion': MAX_SDK_VERSION,
      'tools:replace': 'android:maxSdkVersion',
    }

    config.modResults = manifest
    return config
  })
}
