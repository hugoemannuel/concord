import { isSystemBot } from '../../music/lib/bots'
import type { ProfileData } from './profileTypes'

/** Bot que alguém criou: tem dono, comandos e dá para adicionar, conversar e denunciar. O Maestro e o Salinha Bot, não. */
export const isCommunityBot = (profile: Pick<ProfileData, 'id' | 'is_bot'>): boolean => Boolean(profile.is_bot) && !isSystemBot(profile.id)
