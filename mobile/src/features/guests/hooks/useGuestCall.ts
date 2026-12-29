import { useCallback, useEffect, useState } from 'react'
import { callController } from '../../call/lib/callRuntime'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { getGuestPasses, type GuestPass } from '../api/guestInvites'
import { enterGuestCall } from '../lib/enterGuestCall'
import { guestCallPhase, passOfServer, type GuestCallPhase } from '../lib/guestCallPhase'
import { useGuestSessionStore } from '../store/guestSessionStore'

/** Sai da call e encerra a sessão de visitante deste aparelho (vai para a tela final). */
export function leaveGuestSession(): void {
  void callController.leave()
  useGuestSessionStore.getState().end('left')
}

/** O maior prazo de um setTimeout: acima dele, dispara na hora. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/** Encerra o acesso no fim do prazo (o servidor também tira; isto só adianta a tela). */
function useExpiry(expiresAt: string): void {
  useEffect(() => {
    const ms = new Date(expiresAt).getTime() - Date.now()
    const id = setTimeout(() => useGuestSessionStore.getState().end('expired'), Math.min(MAX_TIMEOUT_MS, Math.max(0, ms)))
    return () => clearTimeout(id)
  }, [expiresAt])
}

/** Movido por um moderador: relê o acesso (nome do canal novo). */
function useMovedPass(pass: GuestPass): void {
  const channelId = useCallSessionStore((s) => s.channelId)
  useEffect(() => {
    if (!channelId || channelId === pass.channel_id) return
    getGuestPasses()
      .then((passes) => {
        const current = passOfServer(passes, pass.server_id)
        if (current) useGuestSessionStore.getState().setPass(current)
      })
      .catch(() => {})
  }, [channelId, pass.channel_id, pass.server_id])
}

/**
 * A call do visitante sem conta: entra no canal do acesso ao abrir a tela, avisa
 * quando ele sai (para voltar) e acompanha mover e fim do prazo.
 */
export function useGuestCall(pass: GuestPass): { phase: GuestCallPhase; rejoin: () => void } {
  const phase = useCallSessionStore((s) => s.phase)
  const [tried, setTried] = useState(false)

  const rejoin = useCallback(() => {
    setTried(false)
    void enterGuestCall(useGuestSessionStore.getState().pass ?? pass).finally(() => setTried(true))
  }, [pass])

  // Ao abrir a tela entra na call; voltar depois é pelo botão.
  useEffect(() => {
    if (useCallSessionStore.getState().phase === 'idle') rejoin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useExpiry(pass.expires_at)
  useMovedPass(pass)
  return { phase: guestCallPhase(phase, tried), rejoin }
}
