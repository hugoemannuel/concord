import { requestByIds } from '../../../shared/api/byIds'

/** Jogo (e, no campo `listening`, a música) de cada id que posso ver; quem não aparece não tem. */
export function fetchActivities(userIds: string[]): Promise<Record<string, unknown>> {
  return requestByIds('/presence/activities', userIds)
}
