import type { Rect, Size } from '../../../shared/lib/menuPosition'

const GAP = 6
/** Altura reservada para a dica (um nome de cargo longo em duas linhas). */
const ROOM = 56

/**
 * Onde a dica do ícone do cargo aparece: acima dele, ou embaixo perto do topo
 * da janela. Da metade direita da tela ela cresce para a esquerda, e nunca sai.
 */
export function roleTipPosition(
  anchor: Rect,
  viewport: Size
): { left?: number; right?: number; top?: number; bottom?: number } {
  const side =
    anchor.left > viewport.width / 2
      ? { right: viewport.width - anchor.right }
      : { left: anchor.left }
  return anchor.top < ROOM
    ? { ...side, top: anchor.bottom + GAP }
    : { ...side, bottom: viewport.height - anchor.top + GAP }
}
