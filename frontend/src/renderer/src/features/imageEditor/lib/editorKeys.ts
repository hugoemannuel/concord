// Teclado do editor de foto. As setas ficam com a peça que está em foco (recorte, alça).
import type { Point } from './cropBox'

export type EditorKey = 'undo' | 'confirm'

interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
}

/** Onde o Enter já tem dono: apertar um botão ou escrever num campo. */
const OWN_ENTER = 'button, input, textarea, a[href]'

/** O que a tecla faz no editor; `owner`: o elemento em foco cuida sozinho do Enter e do desfazer? */
export function editorKey({ key, ctrlKey, metaKey }: KeyLike, owner: 'none' | 'button' | 'text'): EditorKey | null {
  if (owner === 'text') return null
  if (key.toLowerCase() === 'z' && (ctrlKey || metaKey)) return 'undo'
  return key === 'Enter' && owner === 'none' ? 'confirm' : null
}

export function ownerOf(target: Element): 'none' | 'button' | 'text' {
  if (target.matches('input, textarea')) return 'text'
  return target.closest(OWN_ENTER) ? 'button' : 'none'
}

const ARROWS: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }
}

/** Quanto a seta anda (de 0 a 1 da imagem): 1%, ou 5% com Shift. */
export function arrowDelta({ key, shiftKey }: { key: string; shiftKey: boolean }): Point | null {
  const way = ARROWS[key]
  if (!way) return null
  const step = shiftKey ? 0.05 : 0.01
  return { x: way.x * step, y: way.y * step }
}
