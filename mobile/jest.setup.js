// Os ícones do @expo/vector-icons carregam fonte/asset que o Jest não registra.
jest.mock('@expo/vector-icons', () => ({ Ionicons: Object.assign(() => null, { glyphMap: {} }) }))

// O módulo nativo de notificações não existe no Jest; o comportamento real é coberto por testes com portas.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('id-local'),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  getPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
  getDevicePushTokenAsync: jest.fn().mockResolvedValue({ type: 'android', data: 'tok-test' }),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  clearLastNotificationResponseAsync: jest.fn().mockResolvedValue(undefined),
  setNotificationCategoryAsync: jest.fn().mockResolvedValue(null),
  registerTaskAsync: jest.fn().mockResolvedValue(null),
  dismissNotificationAsync: jest.fn().mockResolvedValue(undefined),
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT'
}))

// Resposta pela notificação em segundo plano (ADR 0091): a tarefa é registrada na importação.
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }))

// Módulos nativos de WebRTC/LiveKit não existem no Jest; a lógica da chamada usa uma CallMedia falsa (ADR 0023).
jest.mock('@livekit/react-native', () => ({
  registerGlobals: jest.fn(),
  AudioSession: { startAudioSession: jest.fn().mockResolvedValue(undefined), stopAudioSession: jest.fn().mockResolvedValue(undefined) }
}))
jest.mock('@livekit/react-native-webrtc', () => ({ MediaStreamTrack: jest.fn() }))
jest.mock('livekit-client', () => ({
  Room: jest.fn(),
  RoomEvent: {},
  ConnectionState: { Disconnected: 'disconnected' }
}))

// O Skia é módulo nativo: no Jest vem de um mock que grava as chamadas (tests/mocks/skia.ts).
jest.mock('@shopify/react-native-skia', () => require('./tests/mocks/skia'))

// O Reanimated é módulo nativo: no Jest as shared values são objetos comuns, o estilo animado é
// calculado uma vez e as animações vão direto ao valor final (efeito do perfil, zoom do lightbox).
jest.mock('react-native-reanimated', () => {
  const { useRef } = require('react')
  const { Text, View } = require('react-native')
  return {
    __esModule: true,
    default: { View, Text, createAnimatedComponent: (component) => component },
    useSharedValue: (initial) => {
      const ref = useRef(null)
      if (ref.current === null) ref.current = { value: initial }
      return ref.current
    },
    useAnimatedStyle: (style) => style(),
    useDerivedValue: (compute) => ({ value: compute() }),
    withTiming: (value) => value,
    // Usados por dentro do gesture-handler (detector e eventos dos gestos).
    isSharedValue: () => false,
    useEvent: () => () => {},
    useHandler: () => ({ context: {}, doDependenciesDiffer: false }),
    useComposedEventHandler: () => () => {},
    setGestureState: () => {},
    // Animações de entrada e saída (toast, folhas): no Jest não animam; `.duration()` só encadeia.
    ...Object.fromEntries(
      ['FadeIn', 'FadeOut', 'FadeInDown', 'FadeOutDown', 'FadeInUp', 'FadeOutUp', 'SlideInLeft', 'SlideOutLeft'].map((name) => {
        const layout = { duration: () => layout, delay: () => layout }
        return [name, layout]
      })
    )
  }
})
// Fora do navegador de telas não há foco para ler: nos testes a tela está sempre à vista.
jest.mock('./src/shared/hooks/useScreenSeen', () => ({ useScreenSeen: jest.fn(() => true) }))

jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn, ...args) => fn(...args) }))


// Áudio nativo não existe no Jest; o player de sons é testado com uma porta falsa (soundPlayer.test.ts).
jest.mock('expo-audio', () => {
  const recorder = { uri: 'file:///gravacao.m4a', prepareToRecordAsync: jest.fn(() => Promise.resolve()), record: jest.fn(), stop: jest.fn(() => Promise.resolve()) }
  return {
    createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(), play: jest.fn(), pause: jest.fn(), remove: jest.fn(), addListener: jest.fn(() => ({ remove: jest.fn() })) })),
    // Gravação do áudio do chat: o mesmo gravador falso em todo teste (`__recorder` para conferir).
    useAudioRecorder: jest.fn(() => recorder),
    __recorder: recorder,
    RecordingPresets: { HIGH_QUALITY: { extension: '.m4a' } },
    requestRecordingPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
    setAudioModeAsync: jest.fn(() => Promise.resolve())
  }
})

// O notifee é módulo nativo: no Jest a lógica usa uma porta falsa (callForeground); aqui só para importar sem erro.
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { registerForegroundService: jest.fn(), createChannel: jest.fn(), displayNotification: jest.fn(), stopForegroundService: jest.fn() },
  AndroidImportance: { LOW: 2 },
  AndroidForegroundServiceType: { FOREGROUND_SERVICE_TYPE_MICROPHONE: 128 }
}))

// WebView é nativo: no Jest vira uma View (tests/mocks/webview.tsx).
jest.mock('react-native-webview', () => require('./tests/mocks/webview'))

// Atualização do APK (ADR 0084): arquivos e o instalador do Android são nativos.
jest.mock('expo-file-system', () => {
  const File = jest.fn().mockImplementation((dir, name) => ({
    uri: `file:///cache/${name}`,
    contentUri: `content://salinha/cache/${name}`,
    exists: false,
    delete: jest.fn(),
    rename: jest.fn()
  }))
  File.downloadFileAsync = jest.fn()
  const Directory = jest.fn().mockImplementation(() => ({ list: () => [] }))
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/' } } }
})
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(() => Promise.resolve({ resultCode: 0 })) }))
