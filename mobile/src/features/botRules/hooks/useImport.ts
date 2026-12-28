import { useCallback, useState } from 'react'
import { validateRules, type BotRule, type RuleProblem } from '../api/rules'
import { completeRule, rulesIn } from '../lib/aiAnswer'
import { saveErrorText } from '../lib/problems'
import { withIds } from '../lib/ruleDiff'

export interface Checked {
  incoming: BotRule[]
  warnings: RuleProblem[]
}

export interface ImportState {
  busy: boolean
  error: string
  problems: RuleProblem[]
  /** A resposta que passou na conferência. */
  checked: Checked | null
  check: (text: string) => Promise<void>
  /** Volta para o campo de colar. */
  again: () => void
  /** Roda com `busy` ligado; a falha vira `error`. */
  work: (action: () => Promise<void>) => Promise<void>
}

/** Confere no servidor o que a IA devolveu, antes de salvar. */
export function useImport(botId: string, rules: BotRule[]): ImportState {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<RuleProblem[]>([])
  const [checked, setChecked] = useState<Checked | null>(null)
  const work: ImportState['work'] = async (action) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(saveErrorText(err))
    } finally {
      setBusy(false)
    }
  }
  const check: ImportState['check'] = (text) =>
    work(async () => {
      setProblems([])
      const found = rulesIn(text)
      if (!found) {
        setError('Não achei as regras neste texto. Cole a resposta inteira da IA, com o bloco de código.')
        return
      }
      const report = await validateRules(botId, found)
      if (report.valid) setChecked({ incoming: withIds(found.map(completeRule), rules), warnings: report.warnings })
      else setProblems(report.errors)
    })
  const again = useCallback(() => {
    setError('')
    setChecked(null)
  }, [])
  return { busy, error, problems, checked, check, again, work }
}
