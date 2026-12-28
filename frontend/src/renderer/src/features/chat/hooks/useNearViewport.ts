import { useEffect, useState } from 'react'
import { scrollParent } from '../../../shared/lib/scrollParent'

/**
 * true quando o elemento chega perto da área visível (rootMargin de folga) e
 * fica true para sempre: a mídia só começa a baixar quando vai aparecer.
 */
export function useNearViewport(
  ref: React.RefObject<Element | null>,
  rootMargin = '400px'
): boolean {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const el = ref.current
    if (near || !el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { root: scrollParent(el), rootMargin }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, rootMargin, near])

  return near
}
