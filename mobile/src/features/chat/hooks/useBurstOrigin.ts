import { useEffect, useRef, type ComponentRef } from 'react'
import type { View } from 'react-native'
import { useSuperBurstStore } from '../store/superBurstStore'

/** Liga o chip à animação da super reação dele: quando uma entra em cena, o chip se mede e diz onde está. */
export function useBurstOrigin(messageId: string | undefined, emoji: string) {
  const ref = useRef<ComponentRef<typeof View>>(null)
  const waiting = useSuperBurstStore((s) => s.bursts.find((b) => b.messageId === messageId && b.emoji === emoji && !b.origin)?.id)
  useEffect(() => {
    if (waiting === undefined) return
    // No próximo quadro o chip novo já está no lugar.
    const frame = requestAnimationFrame(() =>
      ref.current?.measureInWindow((x, y, width, height) => useSuperBurstStore.getState().place(waiting, { x: x + width / 2, y: y + height / 2 }))
    )
    return () => cancelAnimationFrame(frame)
  }, [waiting])
  return ref
}
