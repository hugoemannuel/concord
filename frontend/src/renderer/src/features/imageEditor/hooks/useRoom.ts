import { useLayoutEffect, useState, type RefObject } from 'react'
import type { Size } from '../lib/cropBox'

/** O espaço livre dentro do elemento, atualizado quando a janela ou as barras mudam de tamanho. */
export function useRoom(ref: RefObject<HTMLElement | null>): Size | null {
  const [room, setRoom] = useState<Size | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setRoom({ width: Math.max(1, width), height: Math.max(1, height) })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return room
}
