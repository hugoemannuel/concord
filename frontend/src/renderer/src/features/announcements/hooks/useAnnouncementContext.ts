import { useApoioStore } from '../../apoio/store/apoioStore'
import { useAuthStore } from '../../auth/store/authStore'
import { announcesRetro, useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { useThemeStore } from '../../settings/store/themeStore'
import type { AnnouncementContext } from '../lib/types'

/** O estado do app que as condições dos anúncios leem; muda, o portão reavalia. */
export function useAnnouncementContext(): AnnouncementContext {
  const apoioOpen = useApoioStore((s) => Boolean(s.view?.open))
  const natalOn = useThemeStore((s) => s.seasonal)
  const retrospectivaOpen = useRetrospectivaStore(announcesRetro)
  const accountCreatedAt = useAuthStore((s) => s.user?.created_at)
  return { apoioOpen, natalOn, retrospectivaOpen, accountCreatedAt }
}
