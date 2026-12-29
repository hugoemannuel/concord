import { useEffect } from 'react'
import type { Bot } from '../api/bots'
import { useMyBotsStore } from '../store/myBotsStore'

/** Um bot meu, no formato do LoadGate. Falhou também quando a lista chegou sem ele: apagado, ou não é meu. */
export function useMyBot(botId: string): { data: Bot | null; failed: boolean; reload: () => void } {
  const { bots, failed, load } = useMyBotsStore()
  useEffect(() => {
    if (!useMyBotsStore.getState().bots) void load()
  }, [load])
  const data = bots?.find((b) => b.id === botId) ?? null
  return { data, failed: failed || (bots !== null && !data), reload: () => void load() }
}
