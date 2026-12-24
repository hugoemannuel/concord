import { ChevronRightIcon } from '../../../../shared/ui/icons'
import type { BotRule } from '../../api/rules'
import { actionsPhrase, triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'

/** "Quando alguém entrar > mande uma mensagem em #geral". */
export default function RulePhrase({
  rule,
  rules,
  places
}: {
  rule: BotRule
  /** Todas: o nome do botão está na mensagem de outra regra. */
  rules: BotRule[]
  places: Places | null
}): React.JSX.Element {
  return (
    <span className="min-w-0 break-words text-ds-sm text-normal">
      <span className="font-medium text-strong">{triggerPhrase(rule.trigger, rules)}</span>
      <ChevronRightIcon size={16} className="mx-1 inline-block align-text-bottom text-muted" />
      <span className="sr-only">, </span>
      {actionsPhrase(rule.actions, places)}
    </span>
  )
}
