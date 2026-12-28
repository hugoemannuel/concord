// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/ruleDiff.ts): mantenha os dois iguais.
import type { BotRule } from '../api/rules'
import { newRuleId } from './draft'

// O que muda no bot ao importar regras, para a pessoa ver antes de salvar.

export type ImportMode = 'add' | 'replace'

export interface RuleChange {
  kind: 'new' | 'changed' | 'removed' | 'same'
  rule: BotRule
}

export interface ImportPlan {
  /** A lista que vai ser salva. */
  rules: BotRule[]
  changes: RuleChange[]
}

/** O JSON com as chaves em ordem: a IA não as escreve sempre igual. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && v !== false && !(Array.isArray(v) && v.length === 0))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, canonical(v)])
  )
}

const essence = ({ name, enabled, trigger, conditions, actions }: BotRule): string =>
  JSON.stringify(canonical({ name, off: !enabled, trigger, conditions, actions }))

/** A mesma regra de antes: pelo id, pelo comando, pelo botão ou pelo nome. */
function sameRule(a: BotRule, b: BotRule): boolean {
  if (a.id && a.id === b.id) return true
  if (a.trigger.type !== b.trigger.type) return false
  if (a.trigger.type === 'command') return a.trigger.name === b.trigger.name
  if (a.trigger.type === 'button') return a.trigger.custom_id === b.trigger.custom_id
  return a.name !== '' && a.name === b.name
}

/** Id novo para o que não é deste bot: tentar salvar de novo não duplica a regra. */
export const withIds = (incoming: BotRule[], current: BotRule[]): BotRule[] =>
  incoming.map((r) => (current.some((old) => old.id === r.id) ? r : { ...r, id: newRuleId() }))

export function planImport(current: BotRule[], incoming: BotRule[], mode: ImportMode): ImportPlan {
  const left = [...current]
  const fresh = incoming.map((rule): RuleChange => {
    const at = left.findIndex((old) => sameRule(old, rule))
    if (at < 0) return { kind: 'new', rule }
    const [old] = left.splice(at, 1)
    return { kind: essence(old) === essence(rule) ? 'same' : 'changed', rule: { ...rule, id: old.id } }
  })
  if (mode === 'replace') {
    return { rules: fresh.map((c) => c.rule), changes: [...fresh, ...left.map((rule): RuleChange => ({ kind: 'removed', rule }))] }
  }
  // Juntar: as de antes ficam no lugar; as que mudaram, também.
  const byId = new Map(fresh.filter((c) => c.kind !== 'new').map((c) => [c.rule.id, c.rule]))
  const added = fresh.filter((c) => c.kind === 'new').map((c) => c.rule)
  return { rules: [...current.map((r) => byId.get(r.id) ?? r), ...added], changes: fresh }
}
