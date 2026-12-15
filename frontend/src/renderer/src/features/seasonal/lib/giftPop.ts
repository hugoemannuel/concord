// O clique num presente que está caindo (FestiveShow). Puro.

/** O que o clique no presente precisa do evento (o do React ou um de teste). */
export interface PopEvent {
  preventDefault: () => void
  currentTarget: { getBoundingClientRect: () => { left: number; top: number; width: number; height: number } }
}

/**
 * O clique num presente: estoura no centro dele. O preventDefault impede que o
 * clique tire o foco de onde a pessoa estava (a caixa de mensagem) e feche o
 * teclado no celular.
 */
export function popAt(id: number, onPop: (id: number, x: number, y: number) => void) {
  return (e: PopEvent): void => {
    e.preventDefault()
    const box = e.currentTarget.getBoundingClientRect()
    onPop(id, Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2))
  }
}
