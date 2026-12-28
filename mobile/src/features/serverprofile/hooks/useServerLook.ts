import type { TextStyle } from 'react-native'
import { lookOfTheme } from '../lib/lookOfTheme'
import type { ServerBackdropLook } from '../lib/serverBackdrop'
import { useServerProfileStore } from '../store/serverProfileStore'
import { useServerThemePrefStore } from '../store/serverThemePrefStore'

/** O fundo do servidor em uso; null sem servidor, sem fundo escolhido ou com os fundos desligados em Aparência. */
export function useServerLook(serverId: string | undefined): ServerBackdropLook | null {
  const theme = useServerProfileStore((s) => (serverId ? s.byServer[serverId]?.theme : undefined))
  const enabled = useServerThemePrefStore((s) => s.enabled)
  return enabled ? lookOfTheme(theme) : null
}

const inks = new WeakMap<ServerBackdropLook, TextStyle>()

/** A cor de texto do servidor para um texto da lista de canais ou da conversa; undefined = a do tema da pessoa. */
export function useServerInk(serverId: string | undefined): TextStyle | undefined {
  const look = useServerLook(serverId)
  if (!look?.text) return undefined
  const known = inks.get(look) ?? { color: look.text }
  inks.set(look, known)
  return known
}
