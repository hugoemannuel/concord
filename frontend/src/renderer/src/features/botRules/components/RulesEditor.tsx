import { useCallback, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Bot } from '../../bots/api/bots'
import LoadGate from '../../bots/components/LoadGate'
import type { RulesEditorProps } from '../../bots/lib/rulesEditorSlot'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import { validateRules, type BotRule, type Trigger } from '../api/rules'
import { useBotPlace } from '../hooks/useBotPlace'
import { useRules, type RulesOfBot } from '../hooks/useRules'
import { newRuleId, putRule, putRules } from '../lib/draft'
import { errorsOfRule, problemsOf, saveErrorText, type FieldErrors } from '../lib/problems'
import { planImport } from '../lib/ruleDiff'
import ImportPanel from './ai/ImportPanel'
import RuleForm from './form/RuleForm'
import NewRule from './list/NewRule'
import RuleList from './list/RuleList'

type View =
  | { kind: 'list' }
  | { kind: 'new'; trigger: Trigger | null }
  | { kind: 'edit'; rule: BotRule; isNew: boolean }
  | { kind: 'import' }

const LIST: View = { kind: 'list' }

interface SaveRule {
  errors: FieldErrors
  refusals: number
  saving: boolean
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
  const submit = async (rule: BotRule, isNew: boolean): Promise<void> => {
    checks.current++
    let at = 0
    setSaving(true)
    try {
      await save((now) => {
        const next = putRule(now, rule)
        at = next.index
        return next.rules
      })
      setErrors({})
      showToast.success(isNew ? 'Regra criada. O bot já está fazendo isto.' : 'Regra salva.')
      onSaved()
    } catch (err) {
      const found = errorsOfRule(problemsOf(err), at)
      setErrors(found)
      setRefusals((n) => n + 1)
      if (Object.keys(found).length === 0) showToast.error(saveErrorText(err))
    } finally {
      setSaving(false)
    }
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

  return (
    <LoadGate state={rules} failedText="Não foi possível carregar as regras.">
      {(list) => {
        if (view.kind === 'new') {
          return <NewRule start={view.trigger} rules={list} places={place.places} onReady={edit} onClose={toList} />
        }
        if (view.kind === 'edit') {
          return (
            <RuleForm
              bot={bot}
              initial={view.rule}
              isNew={view.isNew}
              rules={list.filter((r) => r.id !== view.rule.id)}
              place={place}
              errors={form.errors}
              refusals={form.refusals}
              saving={form.saving}
              onSave={(rule) => void submit(rule, view.isNew)}
              onRecheck={form.recheck}
              onClose={toList}
            />
          )
        }
        if (view.kind === 'import') {
          return (
            <ImportPanel
              botId={bot.id}
              rules={list}
              places={place.places}
              onClose={toList}
              onSave={async (mode, incoming) => {
                await rules.save((now) => planImport(now, incoming, mode).rules)
                showToast.success('Regras salvas. O bot já está usando.')
                toList()
              }}
            />
          )
        }
        return (
          <RuleList
            rules={list}
            place={place}
            busy={busy}
            onNew={(trigger) => setView({ kind: 'new', trigger })}
            onEdit={edit}
            onImport={() => setView({ kind: 'import' })}
            onToggle={(rule) => void change((now) => now.map((r) => (r.id === rule.id ? { ...r, enabled: !rule.enabled } : r)))}
            onDelete={async (rule) => void (await change((now) => now.filter((r) => r.id !== rule.id)))}
            onUseTemplate={async (template, built) => {
              if (await change((now) => putRules(now, built))) {
                showToast.success(template.after?.(built) ?? 'Pronto. O bot já está fazendo isto.')
              }
            }}
          />
        )
      }}
    </LoadGate>
  )
}

/** Bot sem código: as regras de um bot, em frases. */
export default function RulesEditor({ botId, serverId }: RulesEditorProps): React.JSX.Element | null {
  const bot = useMyBotsStore((s) => s.bots?.find((b) => b.id === botId))
  return bot ? <Editor key={botId} bot={bot} serverId={serverId} /> : null
}
