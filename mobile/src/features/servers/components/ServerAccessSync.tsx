import { useClosedScreens } from '../hooks/useClosedScreens'

/** Canal apagado, em tempo real. Não desenha nada. */
export function ServerAccessSync() {
  useClosedScreens()
  return null
}
