import { isNatalTheme } from '../../../shared/theme/tokens'
import { useApoioStore } from '../../apoio/store/apoioStore'
import { announcesRetro, useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { usePhoneActivityOffered } from '../../activity/hooks/usePhoneActivityOffered'
import { useAuthStore } from '../../auth/store/authStore'
import type { AnnouncementContext } from '../lib/types'

/** O estado do app que as condições dos anúncios leem (`available` no registro). */
export function useAnnouncementContext(accountCreatedAt?: string): AnnouncementContext {
  const apoioOpen = useApoioStore((s) => Boolean(s.view?.open))
  const retrospectivaOpen = useRetrospectivaStore(announcesRetro)
  const phoneActivity = usePhoneActivityOffered(useAuthStore((s) => s.user?.id))
  return { natalOn: isNatalTheme, apoioOpen, retrospectivaOpen, accountCreatedAt, phoneActivity }
}
