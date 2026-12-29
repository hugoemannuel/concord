import { useState } from 'react'
import { BotScreenFrame } from '../../../bots/components/BotScreenFrame'
import type { ActionType, BotRule, Trigger } from '../../api/rules'
import { useBackGuard } from '../../../bots/hooks/useBackGuard'
import { actionsFor, TRIGGERS } from '../../lib/catalog'
import { newAction, newRule, newTrigger } from '../../lib/draft'
import { triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'
import { StepTitle } from '../form/Part'
import { ChoiceList } from './ChoiceList'

interface NewRuleProps {
  /** Já se sabe o gatilho (o botão que ainda não faz nada). */
  start: Trigger | null
  rules: BotRule[]
  places: Places | null
  onReady: (rule: BotRule) => void
  onClose: () => void
}

/** Criar em dois toques: o que dispara e o que o bot faz. O resto é no formulário. */
export function NewRule({ start, rules, places, onReady, onClose }: NewRuleProps) {
  const [trigger, setTrigger] = useState(start)
  const back = (): void => (trigger && !start ? setTrigger(null) : onClose())
  useBackGuard(false, back)
  const pickAction = (type: ActionType): void => {
    if (trigger) onReady(newRule(trigger, newAction(type, places)))
  }
  return (
    <BotScreenFrame title="Nova regra" onBack={back}>
      <StepTitle>{trigger ? `${triggerPhrase(trigger, rules)}, o bot vai…` : 'Quando…'}</StepTitle>
      {trigger ? (
        <ChoiceList key="acao" label="O que o bot faz" options={actionsFor(trigger.type).map((a) => ({ id: a.type, title: a.label, hint: a.hint }))} onPick={pickAction} />
      ) : (
        <ChoiceList key="gatilho" label="O que dispara" options={TRIGGERS.map((t) => ({ id: t.type, title: t.label, hint: t.hint }))} onPick={(type) => setTrigger(newTrigger(type, rules))} />
      )}
    </BotScreenFrame>
  )
}
