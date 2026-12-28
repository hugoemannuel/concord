import { useCallback, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { validateRules, type BotRule } from '../api/rules'
import { putRule } from '../lib/draft'
import { errorsOfRule, type FieldErrors } from '../lib/problems'
import { submitRule, type Refused } from '../lib/submitRule'
import type { RulesOfBot } from './useRules'

export interface SaveRule {
  errors: FieldErrors
  refusals: number
  saving: boolean
  submit: (rule: BotRule, isNew: boolean) => Promise<void>
  /** Confere sem salvar, para o erro sumir quando a pessoa corrige. */
  recheck: (rule: BotRule) => void
  clear: () => void
}

/** Salva uma regra e guarda os erros dos campos dela. */
export function useSaveRule(botId: string, { data, save }: RulesOfBot, onSaved: () => void): SaveRule {
  const [errors, setErrors] = useState<FieldErrors>({})
  const [refusals, setRefusals] = useState(0)
  const [saving, setSaving] = useState(false)
  const checks = useRef(0)
  const recheck = useCallback(
    (rule: BotRule): void => {
      const next = putRule(data ?? [], rule)
      const mine = ++checks.current
      // Sem resposta, os erros de antes ficam: salvar confere de novo.
      validateRules(botId, next.rules).then(
        // Só a última conferência vale: as respostas podem voltar fora de ordem.
        (report) => mine === checks.current && setErrors(errorsOfRule(report.errors, next.index)),
        () => undefined
      )
    },
    [botId, data]
  )
  const finish = (isNew: boolean): void => {
    setErrors({})
    showToast(isNew ? 'Regra criada. O bot já está fazendo isto.' : 'Regra salva.')
    onSaved()
  }
  const refuse = (refused: Refused): void => {
    setErrors(refused.errors)
    setRefusals((n) => n + 1)
    if (refused.notice) showToast(refused.notice, 'error')
  }
  const submit = async (rule: BotRule, isNew: boolean): Promise<void> => {
    checks.current++
    setSaving(true)
    const refused = await submitRule(save, rule)
    setSaving(false)
    if (refused) refuse(refused)
    else finish(isNew)
  }
  return { errors, refusals, saving, submit, recheck, clear: () => setErrors({}) }
}
