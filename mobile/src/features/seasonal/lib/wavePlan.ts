// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/wavePlan.ts): mantenha os dois iguais.
// O que fazer quando chega a hora de uma leva de presentes: o servidor
// (internal/natal) sorteia e conta; sem ele, cai a leva de enfeite. Puro.

import { ApiError } from '../../../shared/api/client'
import type { GiftKind, GiftSpec } from './giftDrop'

export type WavePlan =
  /** Não cai nada agora (cedo demais ou fora da temporada). */
  | { kind: 'none' }
  /** Cai a leva de enfeite, sorteada aqui, que não conta. */
  | { kind: 'local' }
  /** A leva do servidor; `santa`: é a do Papai Noel dourado, com o presente dourado. */
  | { kind: 'server'; gifts: GiftSpec[]; santa: boolean }

const KINDS: readonly GiftKind[] = ['comum', 'raro', 'dourado']

function isSpec(raw: unknown): raw is GiftSpec {
  const spec = raw as Partial<GiftSpec> | null
  return typeof spec?.id === 'string' && spec.id !== '' && KINDS.includes(spec.kind as GiftKind)
}

/** A resposta do POST da leva; qualquer coisa fora do contrato não põe nada em cena. */
export function planFromResponse(raw: unknown): WavePlan {
  const res = raw as { gifts?: unknown; santa?: unknown } | null
  const list = Array.isArray(res?.gifts) ? res.gifts : []
  const gifts = list.filter(isSpec)
  if (gifts.length === 0 || gifts.length !== list.length) return { kind: 'none' }
  return { kind: 'server', gifts, santa: res?.santa === true && gifts[0].kind === 'dourado' }
}

/** Cedo demais ou temporada fechada: nada. Qualquer outro erro: a leva de enfeite. */
export function planFromError(err: unknown): WavePlan {
  const status = err instanceof ApiError ? err.status : 0
  return status === 429 || status === 409 ? { kind: 'none' } : { kind: 'local' }
}
