import notifee, { AndroidForegroundServiceType, AndroidImportance } from '@notifee/react-native'
import { PermissionsAndroid, Platform } from 'react-native'
import type { ForegroundPort, ServiceUse } from './callForeground'

// O único arquivo que fala com o notifee (ADR 0030), fora da cobertura do Jest como o livekitMedia.ts: a lógica
// de quando ligar e desligar fica em callForeground.ts, testada com uma porta falsa.

const CHANNEL = 'chamada-ativa'
const NOTIFICATION = 'chamada-ativa'

/**
 * Registra a tarefa do serviço: uma promessa que não termina mantém o JavaScript rodando com o app em segundo
 * plano (os timers do React Native, e com eles o ping do LiveKit, voltam a andar). Chamar uma vez, na carga do app.
 */
export function registerCallService(): void {
  notifee.registerForegroundService(() => new Promise<void>(() => {}))
}

const { FOREGROUND_SERVICE_TYPE_MICROPHONE, FOREGROUND_SERVICE_TYPE_CAMERA, FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK } = AndroidForegroundServiceType
const TYPES: Record<ServiceUse, AndroidForegroundServiceType> = {
  microphone: FOREGROUND_SERVICE_TYPE_MICROPHONE,
  camera: FOREGROUND_SERVICE_TYPE_CAMERA,
  playback: FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
}
const ANDROID_14 = 34
const PLAYBACK_PERMISSION = 'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK' as Parameters<typeof PermissionsAndroid.check>[0]

/**
 * O tipo para quem só ouve. Antes do Android 14 o de microfone sobe mesmo sem a permissão. Dele em diante é o de
 * reprodução, se o APK instalado o declarar: subir um tipo que o manifest não tem derruba o app.
 */
async function playbackType(): Promise<AndroidForegroundServiceType | null> {
  if (Number(Platform.Version) < ANDROID_14) return TYPES.microphone
  return (await PermissionsAndroid.check(PLAYBACK_PERMISSION)) ? TYPES.playback : null
}

async function serviceTypes(uses: ServiceUse[]): Promise<AndroidForegroundServiceType[]> {
  const types = await Promise.all(uses.map((use) => (use === 'playback' ? playbackType() : TYPES[use])))
  return types.filter((type) => type !== null)
}

/** Muda a cada ligar e desligar: sair no meio do ligar não deixa a notificação presa. */
let turn = 0

export const notifeeForeground: ForegroundPort = {
  async start({ title, uses }) {
    const mine = ++turn
    const foregroundServiceTypes = await serviceTypes(uses)
    if (foregroundServiceTypes.length === 0) return
    await notifee.createChannel({ id: CHANNEL, name: 'Chamada em andamento', importance: AndroidImportance.LOW })
    if (mine !== turn) return
    await notifee.displayNotification({
      id: NOTIFICATION,
      title: title || 'Chamada',
      body: 'Você está em uma chamada',
      android: {
        channelId: CHANNEL,
        asForegroundService: true,
        ongoing: true,
        foregroundServiceTypes,
        pressAction: { id: 'default' }
      }
    })
  },
  async stop() {
    turn++
    await notifee.stopForegroundService()
  }
}
