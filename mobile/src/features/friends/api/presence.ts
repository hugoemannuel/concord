import { requestByIds } from '../../../shared/api/byIds'

// Status efetivo de cada id ("offline" se desconectado ou invisível). Backend antigo mandava true/false.
export type PresenceMap = Record<string, string | boolean>

export function fetchPresence(userIds: string[]): Promise<PresenceMap> {
  return requestByIds('/presence', userIds)
}
