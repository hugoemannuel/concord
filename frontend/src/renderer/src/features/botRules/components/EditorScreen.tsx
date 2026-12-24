import type { Bot } from '../../bots/api/bots'
import type { BotRule, Trigger } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import type { FieldErrors } from '../lib/problems'
import type { ImportMode } from '../lib/ruleDiff'
import ImportPanel from './ai/ImportPanel'
import RuleForm from './form/RuleForm'
import NewRule from './list/NewRule'
import RuleList, { type RuleListActions } from './list/RuleList'

/** Qual tela do editor está aberta. */
export type View =
  | { kind: 'list' }
  | { kind: 'new'; trigger: Trigger | null }
  | { kind: 'edit'; rule: BotRule; isNew: boolean }
  | { kind: 'import' }

export interface FormState {
  errors: FieldErrors
  refusals: number
  saving: boolean
  recheck: (rule: BotRule) => void
}

interface EditorScreenProps extends RuleListActions {
  bot: Bot
  view: View
  rules: BotRule[]
  place: BotPlace
  busy: boolean
  form: FormState
  onSubmit: (rule: BotRule, isNew: boolean) => void
  onImported: (mode: ImportMode, incoming: BotRule[]) => Promise<void>
  onClose: () => void
}

/** A lista, os passos de criar, o formulário ou a colagem da IA. */
export default function EditorScreen({
  bot,
  view,
  rules,
  place,
  busy,
  form,
  onSubmit,
  onImported,
  onClose,
  ...list
}: EditorScreenProps): React.JSX.Element {
  switch (view.kind) {
    case 'new':
      return <NewRule start={view.trigger} rules={rules} places={place.places} onReady={list.onEdit} onClose={onClose} />
    case 'edit':
      return (
        <RuleForm
          bot={bot}
          initial={view.rule}
          isNew={view.isNew}
          rules={rules.filter((r) => r.id !== view.rule.id)}
          place={place}
          errors={form.errors}
          refusals={form.refusals}
          saving={form.saving}
          onSave={(rule) => onSubmit(rule, view.isNew)}
          onRecheck={form.recheck}
          onClose={onClose}
        />
      )
    case 'import':
      return <ImportPanel botId={bot.id} rules={rules} places={place.places} onClose={onClose} onSave={onImported} />
    default:
      return <RuleList rules={rules} place={place} busy={busy} {...list} />
  }
}
