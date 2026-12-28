import { useEffect } from 'react'
import { listInstallTargets, type InstallTarget } from '../api/bots'
import { useBotInstallsStore } from '../store/botInstallsStore'
import { useLoad, type Loaded } from './useLoad'

/** Os servidores em que a pessoa pode pôr o bot; atualiza depois de instalar, sem piscar. */
export function useInstallTargets(botId: string): Loaded<InstallTarget[]> {
  const version = useBotInstallsStore((s) => s.version)
  const targets = useLoad(botId, () => listInstallTargets(botId))
  const { reload } = targets
  useEffect(() => {
    if (version > 0) reload()
  }, [version, reload])
  return targets
}
