import { useCallback, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Bot } from '../../bots/api/bots'
import LoadGate from '../../bots/components/LoadGate'
import type { RulesEditorProps } from '../../bots/lib/rulesEditorSlot'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import { validateRules, type BotRule } from '../api/rules'
import { useBotPlace } from '../hooks/useBotPlace'
import { useRules, type RulesOfBot } from '../hooks/useRules'
import { newRuleId, putRule, putRules } from '../lib/draft'
import { errorsOfRule, saveErrorText, type FieldErrors } from '../lib/problems'
import { planImport, type ImportMode } from '../lib/ruleDiff'
import { submitRule, type Refused } from '../lib/submitRule'
import type { RuleTemplate } from '../lib/templates'
import EditorScreen, { type FormState, type View } from './EditorScreen'

const LIST: View = { kind: 'list' }

interface SaveRule extends FormState {
  submit: (rule: BotRule, isNew: boolean) => Promise<void>
  recheck: (rule: BotRule) => void
  clear: () => void
}

/** Salva uma regra e guarda os erros dos campos dela. */
function useSaveRule(botId: string, { data, save }: RulesOfBot, onSaved: () => void): SaveRule {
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
    showToast.success(isNew ? 'Regra criada. O bot já está fazendo isto.' : 'Regra salva.')
    onSaved()
  }
  const refuse = (refused: Refused): void => {
    setErrors(refused.errors)
    setRefusals((n) => n + 1)
    if (refused.notice) showToast.error(refused.notice)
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

function Editor({ bot, serverId }: { bot: Bot; serverId: string | null }): React.JSX.Element {
  const rules = useRules(bot.id)
  const place = useBotPlace(bot, serverId)
  const [view, setView] = useState<View>(LIST)
  const [busy, setBusy] = useState(false)
  const toList = (): void => setView(LIST)
  const { submit, clear, ...form } = useSaveRule(bot.id, rules, toList)

  /** Muda a lista por fora do formulário; a falha vira aviso. */
  const change = async (edit: (now: BotRule[]) => BotRule[]): Promise<boolean> => {
    setBusy(true)
    try {
      await rules.save(edit)
      return true
    } catch (err) {
      showToast.error(saveErrorText(err))
      return false
    } finally {
      setBusy(false)
    }
  }
  const edit = (rule: BotRule): void => {
    clear()
    setView({ kind: 'edit', rule: { ...rule, id: rule.id ?? newRuleId() }, isNew: !rule.id })
  }

  const importRules = async (mode: ImportMode, incoming: BotRule[]): Promise<void> => {
    await rules.save((now) => planImport(now, incoming, mode).rules)
    showToast.success('Regras salvas. O bot já está usando.')
    toList()
  }
  const addTemplate = async (template: RuleTemplate, built: BotRule[]): Promise<void> => {
    if (!(await change((now) => putRules(now, built)))) return
    showToast.success(template.after?.(built) ?? 'Pronto. O bot já está fazendo isto.')
  }

  return (
    <LoadGate state={rules} failedText="Não foi possível carregar as regras.">
      {(list) => (
        <EditorScreen
          bot={bot}
          view={view}
          rules={list}
          place={place}
          busy={busy}
          form={form}
          onSubmit={(rule, isNew) => void submit(rule, isNew)}
          onImported={importRules}
          onClose={toList}
          onNew={(trigger) => setView({ kind: 'new', trigger })}
          onEdit={edit}
          onImport={() => setView({ kind: 'import' })}
          onToggle={(rule) =>
            void change((now) => now.map((r) => (r.id === rule.id ? { ...r, enabled: !rule.enabled } : r)))
          }
          onDelete={async (rule) => void (await change((now) => now.filter((r) => r.id !== rule.id)))}
          onUseTemplate={addTemplate}
        />
      )}
    </LoadGate>
  )
}

/** Bot sem código: as regras de um bot, em frases. */
export default function RulesEditor({ botId, serverId }: RulesEditorProps): React.JSX.Element | null {
  const bot = useMyBotsStore((s) => s.bots?.find((b) => b.id === botId))
  return bot ? <Editor key={botId} bot={bot} serverId={serverId} /> : null
}
