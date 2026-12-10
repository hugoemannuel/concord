import * as Notifications from 'expo-notifications'
import { AppState } from 'react-native'
import { CALLS_CHANNEL, MESSAGES_CHANNEL } from './channels'
import type { PushPlatform } from './pushRegistration'
import { isRepliable, parseReplyResponse, REPLY_CATEGORY, type QuickReplyInput } from './quickReply'
import { registerQuickReplyTask } from './quickReplyTask'
import { registerReplyCategory } from './replyCategory'

export { CALLS_CHANNEL, MESSAGES_CHANNEL }

/**
 * Com o app aberto só aparece o aviso que o próprio app cria (`in_app`: DM ou menção fora da conversa aberta);
 * um push que chegue nesse meio tempo fica quieto, porque o aviso local já cobre a mesma mensagem.
 */
export function foregroundBehavior(data: Record<string, unknown> | undefined): Notifications.NotificationBehavior {
  const show = data?.in_app === true
  return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false }
}

export function silenceForeground(): void {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => foregroundBehavior(notification.request.content.data as Record<string, unknown> | undefined)
  })
}

/** Mostra agora o aviso do app aberto, no canal das mensagens (o toque usa a mesma rota do push). */
export async function presentInApp(n: { title: string; body: string; data: Record<string, unknown> }): Promise<void> {
  const category = isRepliable(n.data) ? { categoryIdentifier: REPLY_CATEGORY } : {}
  await Notifications.scheduleNotificationAsync({
    content: { title: n.title, body: n.body, data: n.data, ...category },
    trigger: { channelId: MESSAGES_CHANNEL }
  })
}

/** O Responder é extra: se falhar, o push (permissão e token) segue sem ele. */
async function registerReplyActions(): Promise<void> {
  await registerReplyCategory().catch(() => {})
  await registerQuickReplyTask().catch(() => {})
}

async function requestPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  return (await Notifications.requestPermissionsAsync()).granted
}

async function getToken(): Promise<string | null> {
  const token = await Notifications.getDevicePushTokenAsync()
  return typeof token.data === 'string' && token.data !== '' ? token.data : null
}

export const expoPlatform: PushPlatform = {
  async ensureChannel() {
    await Notifications.setNotificationChannelAsync(MESSAGES_CHANNEL, {
      name: 'Mensagens',
      importance: Notifications.AndroidImportance.HIGH
    })
    await Notifications.setNotificationChannelAsync(CALLS_CHANNEL, {
      name: 'Chamadas',
      importance: Notifications.AndroidImportance.HIGH
    })
    await registerReplyActions()
  },
  requestPermission,
  getToken,
  onTokenChange(cb) {
    const sub = Notifications.addPushTokenListener((t) => {
      if (typeof t.data === 'string') cb(t.data)
    })
    return () => sub.remove()
  }
}

type Data = Record<string, unknown> | undefined

/** Toque na notificação com o app aberto ou em segundo plano (o botão Responder fica com onQuickReply). */
export function onNotificationTap(cb: (data: Data) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    if (r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) cb(r.notification.request.content.data)
  })
  return () => sub.remove()
}

/**
 * Resposta digitada na notificação com o app na frente. Fora da frente o
 * expo-notifications entrega a mesma resposta à tarefa em segundo plano também; ela
 * envia, e aqui não, senão a mensagem sai duplicada.
 */
export function onQuickReply(cb: (input: QuickReplyInput) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const input = AppState.currentState === 'active' ? parseReplyResponse(r) : null
    if (input) cb(input)
  })
  return () => sub.remove()
}

/** Toque que abriu o app do zero (consumido uma vez, para não reabrir a tela a cada início). */
export async function takeLaunchTap(): Promise<Data> {
  const response = await Notifications.getLastNotificationResponseAsync()
  if (!response) return undefined
  await Notifications.clearLastNotificationResponseAsync()
  // A última resposta pode ser um Responder (já enviado em segundo plano): não abre a conversa.
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return undefined
  return response.notification.request.content.data
}
