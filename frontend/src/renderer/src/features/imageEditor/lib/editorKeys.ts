// Teclado do editor de foto. As setas ficam com a peça que está em foco (recorte, alça).
import type { Box, Point } from './cropBox'
import type { PlacedLayer } from './layers'
import { moveItem, resizeItem, turnItem } from './placing'

export type EditorKey = 'undo' | 'confirm'

interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
}

/** Onde o Enter já tem dono: apertar um botão ou escrever num campo. */
const OWN_ENTER = 'button, input, textarea, a[href], [role="button"]'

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

/** Passos do teclado e dos botões da peça. */
export const GROW = 1.1
export const TURN = Math.PI / 12

const ITEM_KEYS: Record<string, (item: PlacedLayer) => PlacedLayer> = {
  '+': (item) => resizeItem(item, GROW),
  '=': (item) => resizeItem(item, GROW),
  '-': (item) => resizeItem(item, 1 / GROW),
  r: (item) => turnItem(item, TURN),
  R: (item) => turnItem(item, -TURN)
}

/** A peça em foco: setas movem, + e - mudam o tamanho e R gira. */
function adjusted(
  e: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean },
  item: PlacedLayer,
  bounds: Box
): PlacedLayer | null {
  if (e.ctrlKey || e.metaKey) return null
  const by = arrowDelta(e)
  return by ? moveItem(item, by, bounds) : (ITEM_KEYS[e.key]?.(item) ?? null)
}

export type ItemAction = { kind: 'put'; item: PlacedLayer } | { kind: 'open' } | { kind: 'remove' }

const ITEM_ACTIONS: Record<string, ItemAction> = {
  Enter: { kind: 'open' },
  Delete: { kind: 'remove' },
  Backspace: { kind: 'remove' }
}

/** O que a tecla faz com a peça em foco: ajusta, abre o texto (Enter) ou apaga (Delete). */
export function itemKey(...args: Parameters<typeof adjusted>): ItemAction | null {
  const item = adjusted(...args)
  return item ? { kind: 'put', item } : (ITEM_ACTIONS[args[0].key] ?? null)
}
