import { useCallback, useState, type ReactNode } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { Bot } from '../../bots/api/bots'
import { BotScreenFrame } from '../../bots/components/BotScreenFrame'
import { LoadGate } from '../../bots/components/LoadGate'
import type { BotRule, Trigger } from '../api/rules'
import { useBotPlace } from '../hooks/useBotPlace'
import { useRules } from '../hooks/useRules'
import { useSaveRule } from '../hooks/useSaveRule'
import { newRuleId, putRules } from '../lib/draft'
import { saveErrorText } from '../lib/problems'
import { planImport, type ImportMode } from '../lib/ruleDiff'
import type { RuleTemplate } from '../lib/templates'
import { ImportPanel } from './ai/ImportPanel'
import { RuleForm } from './form/RuleForm'
import { NewRule } from './list/NewRule'
import { RuleList } from './list/RuleList'

/** Qual tela do editor está aberta. */
type View = { kind: 'list' } | { kind: 'new'; trigger: Trigger | null } | { kind: 'edit'; rule: BotRule; isNew: boolean } | { kind: 'import' }

const LIST: View = { kind: 'list' }

interface RulesEditorProps {
  bot: Bot
  /** O servidor escolhido (canais e cargos); null = nenhum ainda. */
  serverId: string | null
  /** Começa em "Colar da IA". */
  startImporting?: boolean
  onBack: () => void
  /** O que vai no topo da lista: onde o bot fica. */
  children?: ReactNode
}

/** Bot sem código: as regras em frases, os passos de criar, o formulário e a colagem da IA. */
export function RulesEditor({ bot, serverId, startImporting = false, onBack, children }: RulesEditorProps) {
  const rules = useRules(bot.id)
  const place = useBotPlace(bot, serverId)
  const [view, setView] = useState<View>(startImporting ? { kind: 'import' } : LIST)
  const [busy, setBusy] = useState(false)
  const toList = useCallback((): void => setView(LIST), [])
  const { submit, clear, ...form } = useSaveRule(bot.id, rules, toList)

  /** Muda a lista por fora do formulário; a falha vira aviso. */
  const change = async (edit: (now: BotRule[]) => BotRule[]): Promise<boolean> => {
    setBusy(true)
    try {
      await rules.save(edit)
      return true
    } catch (err) {
      showToast(saveErrorText(err), 'error')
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
    showToast('Regras salvas. O bot já está usando.')
    toList()
  }
  const addTemplate = async (template: RuleTemplate, built: BotRule[]): Promise<void> => {
    if (!(await change((now) => putRules(now, built)))) return
    showToast(template.after?.(built) ?? 'Pronto. O bot já está fazendo isto.')
  }

  const list = rules.data
  if (list && view.kind === 'new') return <NewRule start={view.trigger} rules={list} places={place.places} onReady={edit} onClose={toList} />
  if (list && view.kind === 'import') return <ImportPanel botId={bot.id} rules={list} places={place.places} onClose={toList} onSave={importRules} />
  if (list && view.kind === 'edit') {
    return (
      <RuleForm
        key={view.rule.id}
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
  return (
    <BotScreenFrame title={`Regras de ${bot.name}`} onBack={onBack}>
      {children}
      <LoadGate state={rules} failedText="Não foi possível carregar as regras.">
        {(loaded) => (
          <RuleList
            rules={loaded}
            place={place}
            busy={busy}
            onNew={(trigger) => setView({ kind: 'new', trigger })}
            onEdit={edit}
            onImport={() => setView({ kind: 'import' })}
            onToggle={(rule) => void change((now) => now.map((r) => (r.id === rule.id ? { ...r, enabled: !rule.enabled } : r)))}
            onDelete={async (rule) => void (await change((now) => now.filter((r) => r.id !== rule.id)))}
            onUseTemplate={addTemplate}
          />
        )}
      </LoadGate>
    </BotScreenFrame>
  )
}
