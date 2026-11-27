module.exports = function (api) {
  api.cache(true)
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    // Reanimated 4 compila sus worklets con este plugin. NativeWind lo
    // necesita para las transiciones, y tiene que ir el último.
    plugins: ['react-native-worklets/plugin'],
  }
}
