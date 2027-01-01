import { useEffect, useState } from 'react'
import type { MiniPlayerViewport } from '../lib/miniPlayerPosition'

/** Janela menos a barra de título própria (var --titlebar-height do TitleBar). */
export function readAppViewport(): MiniPlayerViewport {
  const bar = getComputedStyle(document.documentElement).getPropertyValue('--titlebar-height')
  return { width: window.innerWidth, height: window.innerHeight, top: parseFloat(bar) || 0 }
}

/** A área útil da janela, atualizada quando ela muda de tamanho. */
export function useAppViewport(): MiniPlayerViewport {
  const [viewport, setViewport] = useState(readAppViewport)

  // Lê de novo ao montar: a altura da barra de título só existe depois do
  // layout effect do TitleBar.
  useEffect(() => {
    const onResize = (): void => setViewport(readAppViewport())
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return viewport
}
