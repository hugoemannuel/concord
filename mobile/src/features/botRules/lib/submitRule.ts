// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/submitRule.ts): mantenha os dois iguais.
import type { BotRule } from '../api/rules'
import { putRule } from './draft'
import { errorsOfRule, problemsOf, saveErrorText, type FieldErrors } from './problems'

export interface Refused {
  /** Os campos da regra que o servidor recusou. */
  errors: FieldErrors
  /** O que avisar quando a falha não é de um campo dela. */
  notice: string
}

/** Salva a regra na lista de agora. null = salvou. */
export async function submitRule(
  save: (change: (now: BotRule[]) => BotRule[]) => Promise<unknown>,
  rule: BotRule
): Promise<Refused | null> {
  let at = 0
  try {
    await save((now) => {
      const next = putRule(now, rule)
      at = next.index
      return next.rules
    })
    return null
  } catch (err) {
    const errors = errorsOfRule(problemsOf(err), at)
    return { errors, notice: Object.keys(errors).length === 0 ? saveErrorText(err) : '' }
  }
}
