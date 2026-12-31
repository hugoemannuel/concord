import config from '../app.config'
import { appVersion } from '../plugins/appVersion'
import { incomingLink } from '../src/features/links/lib/incomingLink'

describe('app.config (voz)', () => {
  it('declara as permissões de áudio e o serviço em primeiro plano de microfone', () => {
    expect(config.android?.permissions).toEqual(
      expect.arrayContaining([
        'android.permission.RECORD_AUDIO',
        'android.permission.MODIFY_AUDIO_SETTINGS',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MICROPHONE'
      ])
    )
  })

  it('declara o serviço de captura de tela (ADR 0027); a câmera (da chamada e das fotos) vem do plugin do seletor de imagens', () => {
    const permissions = config.android?.permissions ?? []
    expect(permissions).toContain('android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION')
    expect(permissions).not.toContain('android.permission.CAMERA')
  })

  it('registra os plugins nativos do LiveKit e do WebRTC', () => {
    const names = (config.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p))
    expect(names).toEqual(expect.arrayContaining(['@livekit/react-native-expo-plugin', '@config-plugins/react-native-webrtc']))
  })

  it('os links do site que o Android entrega ao app são os que ele sabe abrir', () => {
    const rest: Record<string, string> = {
      '/convite/': 'K7P2QX9M',
      '/visitante/': 'a'.repeat(43),
      '/bots/': '11111111-2222-4333-8444-555555555555/adicionar',
      '/aviso/': 'a1',
      '/autorizar': '?client_id=x',
      '/verify-email': '?token=t',
      '/reset-password': '?token=t'
    }
    const [filter] = config.android?.intentFilters ?? []
    expect(filter.autoVerify).toBe(true)
    const data = filter.data as { host: string; pathPrefix: string }[]
    expect(data.map((d) => d.pathPrefix).sort()).toEqual(Object.keys(rest).sort())
    for (const { host, pathPrefix } of data) {
      expect(incomingLink(`https://${host}${pathPrefix}${rest[pathPrefix]}`, 'http://localhost:8080')).not.toBeNull()
    }
  })

  // Regressão: 4 735 sessões de chamada de 651 pessoas chegaram todas como 0.1.0.
  it('a versão muda a cada build, com o versionCode', () => {
    expect(appVersion('4346')).toBe('0.1.4346')
    expect(appVersion(undefined)).toBe('0.1.0')
    expect(config.version).toMatch(/^0\.1\.\d+$/)
  })

  it('carimba a hora do build (o "Você está aqui" das Novidades depende dela)', () => {
    expect(Date.parse(String(config.extra?.builtAt))).toBeLessThanOrEqual(Date.now())
  })

  it('declara POST_NOTIFICATIONS: sem ela o Android 13+ não pergunta nem entrega notificação', () => {
    expect(config.android?.permissions).toContain('android.permission.POST_NOTIFICATIONS')
  })

  it('registra o seletor de imagens com o texto da câmera e SEM remover o microfone (microphonePermission: false tira RECORD_AUDIO do APK e mata a voz)', () => {
    const entry = (config.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'expo-image-picker') as [string, Record<string, unknown>]
    expect(entry[1].microphonePermission).not.toBe(false)
    expect(String(entry[1].cameraPermission)).toMatch(/câmera/)
  })

  it('aplica as regras do R8 que o build de release exige (LiveKit)', () => {
    const mods = (config as { mods?: { android?: { dangerous?: unknown } } }).mods
    expect(mods?.android?.dangerous).toBeDefined()
  })

  it('aplica o serviço em primeiro plano da chamada (ADR 0030): sem ele a chamada cai ao ir para outra tela', () => {
    const mods = (config as { mods?: { android?: { manifest?: unknown } } }).mods
    expect(mods?.android?.manifest).toBeDefined()
  })
})
