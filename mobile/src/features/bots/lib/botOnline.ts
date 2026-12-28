// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/botOnline.ts): mantenha os dois iguais.
import { getProfile } from '../../profile/api/users'

/** O perfil também traz o status de agora. */
type WithStatus = { status?: string }

/** O bot está conectado? null = não deu para saber agora (sem rede). */
export async function fetchBotOnline(botId: string): Promise<boolean | null> {
  try {
    return ((await getProfile(botId)) as WithStatus).status !== 'offline'
  } catch {
    return null
  }
}
