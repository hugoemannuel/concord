import { useClosedScreens } from '../hooks/useClosedScreens'
import { useSuspensionLive } from '../hooks/useSuspensionLive'

/** Servidor suspenso e canal apagado, em tempo real. Não desenha nada. */
export function ServerAccessSync() {
  useSuspensionLive()
  useClosedScreens()
  return null
}
