/**
 * Controles sobre o vídeo da transmissão: com mouse só aparecem com o ponteiro
 * no tile (ou com foco de teclado dentro); em toque ficam sempre visíveis.
 * O ancestral precisa da classe `group/tile`.
 */
export const HOVER_REVEAL =
  'transition-opacity [@media(hover:hover)]:opacity-0 focus-within:opacity-100 [@media(hover:hover)]:group-hover/tile:opacity-100'

/**
 * Faixa do topo da live. Desenhando, ela fica sempre à vista e por cima da
 * camada de desenho (z-20, ScreenAnnotationCanvas), senão o clique em
 * "Desenhar" ou no X riscaria a live; só os botões seguram o ponteiro
 * (STRIP_BUTTONS), e o vão entre eles continua desenhável.
 */
export function topStripLayer(isDrawing: boolean): string {
  return isDrawing ? 'z-30 pointer-events-none' : `z-10 ${HOVER_REVEAL}`
}

/** Grupo de botões da faixa do topo: recebe o clique mesmo com a faixa deixando passar. */
export const STRIP_BUTTONS = 'pointer-events-auto'
