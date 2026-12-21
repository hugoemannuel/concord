import { useEffect, useState } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { isChosenStatus, type ChosenStatus } from '../../friends/lib/presenceStatus'

/**
 * O meu status valendo agora. O guardado no aparelho não muda quando eu troco em
 * outro; a presença que o servidor publica, sim. Sem isso, sair do Não perturbe
 * no computador deixaria os lembretes presos no celular.
 */
export function useLiveStatus(): ChosenStatus | undefined {
  const userId = useAuthStore((s) => s.user?.id)
  const saved = useAuthStore((s) => s.user?.status)
  const [live, setLive] = useState<{ saved?: ChosenStatus; status: ChosenStatus } | null>(null)

  useEffect(() => {
    if (!userId) return
    return onWsEvent((event) => {
      const payload = event.payload as { user_id?: string; status?: unknown } | null
      if (event.type !== 'presence:update' || payload?.user_id !== userId) return
      if (isChosenStatus(payload.status)) setLive({ saved, status: payload.status })
    })
  }, [userId, saved])

  // Mudou neste aparelho depois do evento: vale o daqui.
  return live && live.saved === saved ? live.status : saved
}
