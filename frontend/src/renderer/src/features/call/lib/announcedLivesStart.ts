import { useCallStore } from '../store/callStore'
import { setAnnouncedLives } from './announcedLives'

/** Conta à recepção das lives quem está ao vivo. Chamado uma vez na entrada do app. */
export function startAnnouncedLives(): () => void {
  setAnnouncedLives(useCallStore.getState().screenSharers)
  return useCallStore.subscribe((next, prev) => {
    if (next.screenSharers !== prev.screenSharers) setAnnouncedLives(next.screenSharers)
  })
}
