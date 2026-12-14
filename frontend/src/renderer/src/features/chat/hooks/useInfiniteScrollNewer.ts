import { useEffect, useEffectEvent, useRef } from 'react'
import { BOTTOM_PRELOAD_MARGIN, reachedTop, topWatchTargets } from '../lib/infiniteScroll'

/**
 * Scroll infinito para baixo no modo janela histórica (após pular para uma
 * mensagem antiga): quando o fim da janela chega perto da área visível, busca
 * as mensagens seguintes (`?after=`) até reconectar ao presente.
 */
export function useInfiniteScrollNewer({
  scrollRef,
  detached,
  loading,
  resetKey,
  onReachBottom
}: {
  scrollRef: React.RefObject<HTMLElement | null>
  /** A sala está numa janela histórica (há mensagens mais novas abaixo). */
  detached: boolean
  loading: boolean
  resetKey: string
  onReachBottom: () => Promise<void>
}): React.RefObject<HTMLDivElement | null> {
  const sentinelRef = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  const reach = useEffectEvent(() => {
    if (inFlight.current) return
    inFlight.current = true
    void onReachBottom().finally(() => {
      inFlight.current = false
    })
  })

  useEffect(() => {
    const targets = topWatchTargets(detached && !loading, scrollRef.current, sentinelRef.current)
    if (!targets) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (reachedTop(entries)) reach()
      },
      { root: targets.root, rootMargin: BOTTOM_PRELOAD_MARGIN }
    )
    observer.observe(targets.target)
    return () => observer.disconnect()
  }, [detached, loading, resetKey, scrollRef])

  return sentinelRef
}
