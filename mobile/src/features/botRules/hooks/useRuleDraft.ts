import { useEffect, useRef, useState } from 'react'
import type { ActionType, BotRule, RuleAction, TriggerType } from '../api/rules'
import { actionsFor } from '../lib/catalog'
import { newAction, newTrigger, withTrigger } from '../lib/draft'
import type { Places } from '../lib/places'

export interface RuleDraft {
  rule: BotRule
  change: (patch: Partial<BotRule>) => void
  pickTrigger: (type: TriggerType) => void
  /** null tira a ação. */
  putAction: (at: number, next: RuleAction | null) => void
  addAction: (type: ActionType) => void
}

/** A regra enquanto a pessoa mexe nela. */
export function useRuleDraft(initial: BotRule, rules: BotRule[], places: Places | null): RuleDraft {
  const [rule, setRule] = useState(initial)
  // O que cada gatilho tinha: escolher outro por engano e voltar não perde nada.
  const drafts = useRef<Partial<Record<TriggerType, BotRule>>>({})
  const pickTrigger = (type: TriggerType): void => {
    if (type === rule.trigger.type) return
    drafts.current[rule.trigger.type] = rule
    const before = drafts.current[type]
    const next = before ? { ...rule, trigger: before.trigger, conditions: before.conditions, actions: before.actions } : withTrigger(rule, newTrigger(type, rules))
    setRule(next.actions.length ? next : { ...next, actions: [newAction(actionsFor(type)[0].type, places)] })
  }
  return {
    rule,
    change: (patch) => setRule((r) => ({ ...r, ...patch })),
    pickTrigger,
    putAction: (at, next) => setRule((r) => ({ ...r, actions: r.actions.flatMap((a, i) => (i !== at ? [a] : next ? [next] : [])) })),
    addAction: (type) => setRule((r) => ({ ...r, actions: [...r.actions, newAction(type, places)] }))
  }
}

const RECHECK_MS = 500

/** Com erros na tela, confere de novo quando a pessoa para de mexer. */
export function useRecheck(rule: BotRule, hasErrors: boolean, onRecheck: (rule: BotRule) => void): void {
  const seen = useRef(rule)
  useEffect(() => {
    if (!hasErrors || seen.current === rule) return
    const timer = setTimeout(() => {
      seen.current = rule
      onRecheck(rule)
    }, RECHECK_MS)
    return () => clearTimeout(timer)
  }, [rule, hasErrors, onRecheck])
}
