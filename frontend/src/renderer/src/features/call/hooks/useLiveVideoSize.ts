import { useEffect, useId } from 'react'
import { pictureSide } from '../lib/liveLayer'
import { useLiveVideoSizeStore } from '../store/liveVideoSizeStore'

/**
 * Avisa o liveVideoSizeStore do tamanho da imagem neste <video> da live de
 * `userId` (null = não é live de outra pessoa), para a camada acompanhar.
 */
export function useLiveVideoSize(
  userId: string | null,
  ref: React.RefObject<HTMLVideoElement | null>
): void {
  const key = useId()

  useEffect(() => {
    const el = ref.current
    if (!userId || !el || typeof ResizeObserver === 'undefined') return
    const { report, remove } = useLiveVideoSizeStore.getState()
    const measure = (): void => report(key, userId, pictureSide(el, window.devicePixelRatio))
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    // A proporção da imagem mudou (trocou de janela) ou acabou de chegar.
    el.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      el.removeEventListener('resize', measure)
      remove(key)
    }
  }, [key, userId, ref])
}
