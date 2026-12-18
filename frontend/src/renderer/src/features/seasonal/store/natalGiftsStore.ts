import { create } from 'zustand'
import { catchGift, fetchGiftStatus, requestGiftWave, type GiftStatus } from '../api/natalGifts'
import { planFromError, planFromResponse, type WavePlan } from '../lib/wavePlan'

/**
 * Os presentes de Natal como o servidor contou: o total da pessoa e o bônus de
 * XP do último nível do badge. Sem resposta (servidor antigo, visitante) fica
 * `null`: os presentes viram só enfeite e não há bônus.
 */
interface NatalGiftsState {
  status: GiftStatus | null
  load: () => Promise<void>
  /** O total novo depois de pegar um presente. */
  caught: (total: number) => void
}

export const useNatalGiftsStore = create<NatalGiftsState>()((set, get) => ({
  status: null,
  load: async () => {
    try {
      set({ status: await fetchGiftStatus() })
    } catch {
      // Sem servidor para contar: fica como estava.
    }
  },
  caught: (total) => {
    const { status } = get()
    if (status) set({ status: { ...status, total } })
  }
}))

/** Pede a leva da vez e diz o que o show faz com a resposta. */
export function requestWavePlan(): Promise<WavePlan> {
  return requestGiftWave().then(planFromResponse, planFromError)
}

/**
 * Avisa o servidor que o presente foi pego. Devolve quanto valeu, ou `null` se
 * não contou (vencido, já pego, sem rede). Quem ainda não tem o bônus confere
 * se este presente fez chegar lá.
 */
export async function catchServerGift(id: string): Promise<number | null> {
  try {
    const { gained, total } = await catchGift(id)
    const store = useNatalGiftsStore.getState()
    store.caught(total)
    if (!store.status?.boost.earned) void store.load()
    return gained
  } catch {
    return null
  }
}
