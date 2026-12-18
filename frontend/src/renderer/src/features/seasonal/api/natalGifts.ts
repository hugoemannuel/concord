import { request } from '../../../shared/api/client'

/** Backend: internal/natal (os presentes do tema de Natal que valem badge). */
export interface GiftStatus {
  /** Presentes pegos na temporada (o raro vale 3 e o dourado, 10). */
  total: number
  /** A temporada está aberta: os presentes contam. */
  open: boolean
  boost: {
    /** Pontos percentuais somados ao evento de XP no dia de Natal. */
    percent: number
    /** Chegou ao último nível do badge. */
    earned: boolean
    /** Está valendo agora (ganhou e hoje é 25/12 em Brasília). */
    active: boolean
  }
}

export interface CatchResult {
  /** Quanto este presente valeu. */
  gained: number
  total: number
}

const PATH = '/natal/presentes'

export function fetchGiftStatus(): Promise<GiftStatus> {
  return request<GiftStatus>(PATH)
}

/** Pede a leva da vez; a resposta é conferida em lib/wavePlan. */
export function requestGiftWave(): Promise<unknown> {
  return request<unknown>(`${PATH}/leva`, { method: 'POST' })
}

export function catchGift(id: string): Promise<CatchResult> {
  return request<CatchResult>(`${PATH}/${encodeURIComponent(id)}/pegar`, { method: 'POST' })
}
