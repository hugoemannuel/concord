import { MESSAGE_LIMIT, type Message } from '../api/messages'
import { compareMessages, mergeMessages } from './messageOrder'

/** Teto para mesclar uma janela `around` próxima com o presente já em memória. */
const MAX_MERGED_WINDOW = 150

/**
 * Divide o limite da janela `around` exatamente como o backend: metade antes,
 * o alvo no meio e o restante depois (50 -> 25 antes + alvo + 24 depois).
 */
export function aroundSideLimits(limit = MESSAGE_LIMIT): { before: number; after: number } {
  if (limit <= 1) return { before: 0, after: 0 }
  const before = Math.floor(limit / 2)
  return { before, after: limit - before - 1 }
}

export type AroundWindowResult =
  | { found: false }
  | {
      found: true
      messages: Message[]
      hasOlder: boolean
      /** true: há mensagens mais novas fora da janela (desconectado do presente). */
      detached: boolean
      /** true: a lista da sala foi trocada pela janela histórica. */
      replaced: boolean
    }

function overlapsCurrent(ordered: Message[], current: Message[]): boolean {
  const newestOfWindow = ordered[ordered.length - 1]
  const oldestOfCurrent = current[0]
  return Boolean(newestOfWindow && oldestOfCurrent && compareMessages(newestOfWindow, oldestOfCurrent) >= 0)
}

function canMergeWithPresent(
  ordered: Message[],
  current: Message[],
  currentlyDetached: boolean
): boolean {
  return !currentlyDetached && current.length > 0 && overlapsCurrent(ordered, current)
}

/**
 * Interpreta a resposta de `GET /messages?around=<id>` e decide se a lista da
 * sala continua conectada ao presente ou entra em modo janela histórica.
 */
export function analyzeAroundWindow(input: {
  page: Message[]
  targetId: string
  current: Message[]
  currentlyDetached: boolean
  limit?: number
}): AroundWindowResult {
  const limit = input.limit ?? MESSAGE_LIMIT
  const ordered = mergeMessages([], input.page)
  const targetIdx = ordered.findIndex((m) => m.id === input.targetId)
  if (targetIdx === -1) return { found: false }

  const sides = aroundSideLimits(limit)
  const hasOlder = targetIdx >= sides.before
  const newerCount = ordered.length - 1 - targetIdx
  const hasNewer = newerCount >= sides.after

  if (canMergeWithPresent(ordered, input.current, input.currentlyDetached)) {
    const merged = mergeMessages(input.current, ordered)
    if (merged.length <= MAX_MERGED_WINDOW) {
      return { found: true, messages: merged, hasOlder, detached: false, replaced: false }
    }
  }

  return { found: true, messages: ordered, hasOlder, detached: hasNewer, replaced: true }
}

/** Mescla uma página carregada com `after` (avançando do passado rumo ao presente). */
export function applyNewerPage(
  current: Message[],
  page: Message[],
  limit = MESSAGE_LIMIT
): { messages: Message[]; detached: boolean } {
  return {
    messages: mergeMessages(current, page),
    detached: page.length >= limit
  }
}

/** Prepara a página mais recente ao voltar para a última mensagem. */
export function presentPageResult(
  page: Message[],
  limit = MESSAGE_LIMIT
): { messages: Message[]; hasOlder: boolean } {
  return {
    messages: mergeMessages([], page),
    hasOlder: page.length >= limit
  }
}
