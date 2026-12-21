import type { AppNotification } from './notifications'

/** Aviso de mensagem de canal 18+: só diz que ela chegou, sem o texto. */
export function hideAdultContent(
  notification: AppNotification | null,
  ageRestricted: boolean
): AppNotification | null {
  if (!notification || !ageRestricted) return notification
  return { ...notification, body: 'Nova mensagem em um canal 18+' }
}
