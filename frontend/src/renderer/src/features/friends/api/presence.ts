import { requestByIds } from '../../../shared/api/byIds'

// Status efetivo de cada id ("offline" se desconectado ou invisível). Backend
// antigo mandava true/false.
export type PresenceMap = Record<string, string | boolean>

export function fetchPresence(userIds: string[]): Promise<PresenceMap> {
  return requestByIds('/presence', userIds)
}

// Jogo em andamento de cada id que posso ver (quem não aparece não tem).
export function fetchActivities(userIds: string[]): Promise<Record<string, unknown>> {
  return requestByIds('/presence/activities', userIds)
}
