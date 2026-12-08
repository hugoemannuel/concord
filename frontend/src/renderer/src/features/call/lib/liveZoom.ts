// Zoom na live assistida (issue #729): quando liga e como o tile fica. Puro.

/**
 * off: sem zoom (minha prévia). always: a live em foco. fullscreen: o tile do
 * mosaico/faixa, só em tela cheia (fora dela o clique abre o foco).
 */
export type LiveZoomMode = 'off' | 'always' | 'fullscreen'

/** Zoom ligado: live com vídeo, fora do modo desenho (o traço é medido na imagem inteira). */
export function liveZoomEnabled(s: {
  mode: LiveZoomMode
  inFullscreen: boolean
  hasVideo: boolean
  drawing: boolean
}): boolean {
  if (s.mode === 'off' || !s.hasVideo || s.drawing) return false
  return s.mode === 'always' || s.inFullscreen
}

/** Classes do tile: segura a pinça/rolagem do toque e, ampliada, cursor de mão. */
export function liveZoomClass(enabled: boolean, zoomed: boolean, dragging: boolean): string {
  if (!enabled) return ''
  if (!zoomed) return 'touch-none'
  return dragging ? 'touch-none cursor-grabbing' : 'touch-none cursor-grab'
}
