// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/aiAnswer.ts): mantenha os dois iguais.
import type { BotRule, RuleProblem } from '../api/rules'
import { isRecord } from '../../../shared/lib/listGuards'
import { NO_CONDITIONS } from './draft'

// A resposta que a pessoa cola: costuma vir com explicação em volta e a lista
// dentro de um bloco ```json.

const FENCE = /```[a-z]*\s*\n?([\s\S]*?)```/gi

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/** A lista de regras de um valor: a lista, {rules: [...]} ou uma regra só. */
function listIn(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value
  if (!isRecord(value)) return null
  if (Array.isArray(value.rules)) return value.rules
  return isRecord(value.trigger) ? [value] : null
}

const between = (text: string, open: string, close: string): string =>
  text.slice(Math.max(text.indexOf(open), 0), text.lastIndexOf(close) + 1)

/** As regras escritas no texto, ou null se não há nenhuma. */
export function rulesIn(text: string): unknown[] | null {
  const blocks = Array.from(text.matchAll(FENCE), (m) => m[1])
  for (const candidate of [text, ...blocks, between(text, '[', ']'), between(text, '{', '}')]) {
    const list = listIn(parse(candidate.trim()))
    if (list) return list
  }
  return null
}

/** Completa o que o servidor completaria. Só para regras que ele já aceitou. */
export function completeRule(raw: unknown): BotRule {
  const r = raw as Partial<BotRule>
  return {
    id: r.id,
    name: r.name ?? '',
    enabled: r.enabled ?? true,
    trigger: r.trigger!,
    conditions: { ...NO_CONDITIONS, ...r.conditions },
    actions: r.actions ?? []
  }
}

/** O recado para a IA se corrigir. */
export const correctionRequest = (problems: RuleProblem[]): string =>
  `As regras têm problemas. Corrija e mande a lista JSON inteira de novo, sem explicação:\n${problems
    .map((p) => `- ${p.path}: ${p.message}`)
    .join('\n')}`

/** As regras para guardar ou levar a uma IA: sem o que é só deste bot. */
export const exportText = (rules: BotRule[]): string =>
  JSON.stringify(
    rules.map((r) => ({ name: r.name, enabled: r.enabled, trigger: r.trigger, conditions: r.conditions, actions: r.actions })),
    null,
    2
  )
