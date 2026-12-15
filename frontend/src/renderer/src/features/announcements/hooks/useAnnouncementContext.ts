import { useApoioStore } from '../../apoio/store/apoioStore'
import { useThemeStore } from '../../settings/store/themeStore'
import type { AnnouncementContext } from '../lib/types'

/** O estado do app que as condições dos anúncios leem; muda, o portão reavalia. */
export function useAnnouncementContext(): AnnouncementContext {
  const apoioOpen = useApoioStore((s) => Boolean(s.view?.open))
  const natalOn = useThemeStore((s) => s.seasonal)
  return { apoioOpen, natalOn }
}
