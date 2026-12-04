import { useCallback, useEffect, useState } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { unpinMessage } from '../../chat/api/messageActions'
import { listChannelPins, type PinnedMessage } from '../api/pins'
import { applyPinEvent } from '../lib/pins'

const NO_PINS: PinnedMessage[] = []

/** Fixadas do canal aberto: carrega ao abrir e segue os eventos de fixar/desafixar; DM não tem fixadas. */
export function useChannelPins(channelId: string | null) {
  const [pins, setPins] = useState<PinnedMessage[]>(NO_PINS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    setPins(NO_PINS)
    setLoaded(false)
    if (!channelId) return
    let alive = true
    listChannelPins(channelId)
      .then((list) => alive && setPins(list ?? NO_PINS))
      .catch(() => {})
      .finally(() => alive && setLoaded(true))
    const off = onWsEvent((event) => setPins((cur) => applyPinEvent(cur, channelId, event.type, event.payload as never) ?? cur))
    return () => {
      alive = false
      off()
    }
  }, [channelId])

  const unpin = useCallback(
    async (messageId: string) => {
      if (!channelId) return
      try {
        await unpinMessage(channelId, messageId)
        setPins((cur) => cur.filter((p) => p.id !== messageId))
        showToast('Mensagem desafixada.')
      } catch (err) {
        showToast(err instanceof Error && err.message ? err.message : 'Falha ao desafixar mensagem.', 'error')
      }
    },
    [channelId]
  )

  return { pins, loaded, unpin }
}
