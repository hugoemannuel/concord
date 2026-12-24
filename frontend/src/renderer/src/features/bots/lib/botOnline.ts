import { getProfile } from '../../profile/api/users'

/** O bot está conectado? null = não deu para saber agora (sem rede). */
export async function fetchBotOnline(botId: string): Promise<boolean | null> {
  try {
    return (await getProfile(botId)).status !== 'offline'
  } catch {
    return null
  }
}
