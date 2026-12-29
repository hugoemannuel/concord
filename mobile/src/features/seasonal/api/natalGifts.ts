import { request } from '../../../shared/api/client'
import { planFromError, planFromResponse, type WavePlan } from '../lib/wavePlan'

// Backend: internal/natal (os presentes do tema de Natal que valem badge). Quem sorteia e conta é o servidor.

const PATH = '/natal/presentes'

/** Pede a leva da vez e diz o que o show faz com a resposta. */
export function requestWavePlan(): Promise<WavePlan> {
  return request<unknown>(`${PATH}/leva`, { method: 'POST' }).then(planFromResponse, planFromError)
}

/** Avisa que o presente foi pego. Devolve quanto valeu, ou null se não contou (vencido, já pego, sem rede). */
export async function catchServerGift(id: string): Promise<number | null> {
  try {
    return (await request<{ gained: number }>(`${PATH}/${encodeURIComponent(id)}/pegar`, { method: 'POST' })).gained
  } catch {
    return null
  }
}
