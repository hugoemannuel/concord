// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/popGift.ts): mantenha os dois iguais.
// O que acontece quando a pessoa clica num presente caindo (FestiveShow): som,
// fogos na hora e, se o presente é do servidor, a contagem. Puro: tudo o que
// tem efeito vem de fora.

import type { ShowAction, ShowState } from './festiveShow'
import type { GiftKind } from './giftDrop'

export interface PopDeps {
  dispatch: (action: ShowAction) => void
  playSound: (kind: GiftKind) => void
  /** Avisa o servidor; devolve quanto valeu, ou null se não contou. */
  catchGift: (serverId: string) => Promise<number | null>
}

/** Estoura o presente `id` no ponto (x, y); o que já saiu de cena não faz nada. */
export function popGift(show: ShowState, id: number, x: number, y: number, deps: PopDeps): void {
  const gift = show.gifts.find((g) => g.id === id)
  if (!gift) return
  deps.playSound(gift.kind)
  deps.dispatch({ type: 'pop', id, x, y })
  if (!gift.serverId) return
  void deps.catchGift(gift.serverId).then((gained) => {
    if (gained) deps.dispatch({ type: 'gained', id, gained })
  })
}
