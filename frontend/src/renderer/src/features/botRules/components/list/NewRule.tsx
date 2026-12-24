import { useEffect, useRef, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon } from '../../../../shared/ui/icons'
import type { ActionType, BotRule, Trigger } from '../../api/rules'
import { actionsFor, TRIGGERS } from '../../lib/catalog'
import { newAction, newRule, newTrigger } from '../../lib/draft'
import { triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'
import ChoiceGrid from './ChoiceGrid'

/** Criar em dois toques: o que dispara e o que o bot faz. O resto é no formulário. */
export default function NewRule({
  start,
  rules,
  places,
  onReady,
  onClose
}: {
  /** Já se sabe o gatilho (o botão que ainda não faz nada). */
  start: Trigger | null
  rules: BotRule[]
  places: Places | null
  onReady: (rule: BotRule) => void
  onClose: () => void
}): React.JSX.Element {
  const [trigger, setTrigger] = useState(start)
  const title = useRef<HTMLHeadingElement>(null)
  // Trocou de passo: o foco vai para o título, que diz o que escolher agora.
  useEffect(() => title.current?.focus(), [trigger])
  const pickAction = (type: ActionType): void => {
    if (trigger) onReady(newRule(trigger, newAction(type, places)))
  }
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Button
        variant="ghost"
        size="sm"
        icon={ArrowLeftIcon}
        className="self-start max-sm:min-h-10"
        onClick={() => (trigger && !start ? setTrigger(null) : onClose())}
      >
        Voltar
      </Button>
      <h3 ref={title} tabIndex={-1} className="text-ds-md font-semibold text-strong outline-none focus-visible:underline">
        {trigger ? `${triggerPhrase(trigger, rules)}, o bot vai…` : 'Quando…'}
      </h3>
      {trigger ? (
        <ChoiceGrid
          key="acao"
          label="O que o bot faz"
          options={actionsFor(trigger.type).map((a) => ({ id: a.type, title: a.label, hint: a.hint }))}
          onPick={pickAction}
        />
      ) : (
        <ChoiceGrid
          key="gatilho"
          label="O que dispara"
          options={TRIGGERS.map((t) => ({ id: t.type, title: t.label, hint: t.hint }))}
          onPick={(type) => setTrigger(newTrigger(type, rules))}
        />
      )}
    </div>
  )
}
