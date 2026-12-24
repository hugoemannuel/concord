import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon, PlusIcon } from '../../../../shared/ui/icons'
import { useAuthStore } from '../../../auth/store/authStore'
import type { Bot } from '../../../bots/api/bots'
import { useUnsavedGuard } from '../../../bots/hooks/useUnsavedGuard'
import type { BotRule, RuleAction, TriggerType } from '../../api/rules'
import type { BotPlace } from '../../hooks/useBotPlace'
import { actionsFor, TRIGGERS } from '../../lib/catalog'
import { newAction, newTrigger, withTrigger } from '../../lib/draft'
import { triggerPhrase } from '../../lib/phrase'
import type { PreviewContext } from '../../lib/preview'
import { errorsUnder, type FieldErrors } from '../../lib/problems'
import Field from '../fields/Field'
import TextField from '../fields/TextField'
import NeedsNotice from '../NeedsNotice'
import TryPanel from '../TryPanel'
import ActionCard from './ActionCard'
import ConditionsFields from './ConditionsFields'
import Part from './Part'
import TriggerFields from './TriggerFields'

/** Acrescentar mais uma ação: a lista só tem o que cabe. */
function AddAction({ rule, onAdd }: { rule: BotRule; onAdd: (type: RuleAction['type']) => void }): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  const options = actionsFor(rule.trigger.type, rule.actions.map((a) => a.type))
  if (options.length === 0) return null
  if (!open) {
    return (
      <Button variant="secondary" size="sm" icon={PlusIcon} className="self-start max-sm:min-h-10" onClick={() => setOpen(true)}>
        Fazer mais uma coisa
      </Button>
    )
  }
  return (
    <div role="group" aria-label="O que mais o bot faz" className="flex flex-wrap gap-2">
      {options.map((o) => (
        <Button
          key={o.type}
          variant="ghost"
          size="sm"
          className="max-sm:min-h-10"
          onClick={() => {
            onAdd(o.type)
            setOpen(false)
          }}
        >
          {o.label}
        </Button>
      ))}
    </div>
  )
}

function usePreviewContext(place: BotPlace, rule: BotRule): PreviewContext {
  const user = useAuthStore((s) => s.user)
  const username = user?.username ?? 'voce'
  const displayName = user?.display_name || username
  const { places } = place
  const target = rule.actions.find((a) => a.channel_id)?.channel_id
  const channelName = (places?.channels.find((c) => c.id === target) ?? places?.channels[0])?.name ?? 'geral'
  const serverName = places?.serverName ?? 'seu servidor'
  return useMemo(() => ({ username, displayName, serverName, channelName }), [username, displayName, serverName, channelName])
}

/** Leva o foco ao primeiro campo com erro depois de cada recusa (não a cada correção). */
function useFocusFirstError(refusals: number): React.RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (refusals > 0) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [refusals])
  return ref
}

const RECHECK_MS = 500

/** Com erros na tela, confere de novo quando a pessoa para de mexer. */
function useRecheck(rule: BotRule, hasErrors: boolean, onRecheck: (rule: BotRule) => void): void {
  const seen = useRef(rule)
  useEffect(() => {
    if (!hasErrors || seen.current === rule) return
    const timer = setTimeout(() => {
      seen.current = rule
      onRecheck(rule)
    }, RECHECK_MS)
    return () => clearTimeout(timer)
  }, [rule, hasErrors, onRecheck])
}

/** Uma regra aberta: quando, o que o bot faz, limites, prévia e teste. */
export default function RuleForm({
  bot,
  initial,
  isNew,
  rules,
  place,
  errors,
  refusals = 0,
  saving,
  onSave,
  onRecheck,
  onClose
}: {
  bot: Bot
  initial: BotRule
  /** Ainda não está no bot. */
  isNew: boolean
  /** As outras regras do bot. */
  rules: BotRule[]
  place: BotPlace
  errors: FieldErrors
  /** Quantas vezes o servidor já recusou: cada uma leva o foco ao campo. */
  refusals?: number
  saving: boolean
  onSave: (rule: BotRule) => void
  /** Confere sem salvar, para o erro sumir quando a pessoa corrige. Referência estável. */
  onRecheck: (rule: BotRule) => void
  onClose: () => void
}): React.JSX.Element {
  const [rule, setRule] = useState(initial)
  const dirty = isNew || rule !== initial
  useUnsavedGuard(dirty)
  const ref = useFocusFirstError(refusals)
  useRecheck(rule, Object.keys(errors).length > 0, onRecheck)
  const context = usePreviewContext(place, rule)
  const { places } = place
  // O que cada gatilho tinha: escolher outro por engano e voltar não perde nada.
  const drafts = useRef<Partial<Record<TriggerType, BotRule>>>({})
  const pickTrigger = (type: TriggerType): void => {
    drafts.current[rule.trigger.type] = rule
    const before = drafts.current[type]
    const next = before
      ? { ...rule, trigger: before.trigger, conditions: before.conditions, actions: before.actions }
      : withTrigger(rule, newTrigger(type, rules))
    setRule(next.actions.length ? next : { ...next, actions: [newAction(actionsFor(type)[0].type, places)] })
  }
  const putAction = (at: number, next: RuleAction | null): void =>
    setRule((r) => ({ ...r, actions: r.actions.flatMap((a, i) => (i !== at ? [a] : next ? [next] : [])) }))
  const messages = [...new Set(Object.values(errors))]

  return (
    // Sem <form>: Enter num campo do meio não pode salvar a regra pela metade.
    // Enquanto salva, nada muda: o que se digitasse agora se perderia.
    <div ref={ref} inert={saving} className="flex min-w-0 flex-col gap-6">
      <Button variant="ghost" size="sm" icon={ArrowLeftIcon} className="self-start max-sm:min-h-10" onClick={onClose}>
        {dirty ? 'Descartar e voltar' : 'Voltar às regras'}
      </Button>
      <Part title={triggerPhrase(rule.trigger, [...rules, rule])}>
        <Field label="O que dispara">
          {(ids) => (
            <select
              {...ids}
              value={rule.trigger.type}
              onChange={(e) => pickTrigger(e.target.value as TriggerType)}
              className="glass-input"
            >
              {TRIGGERS.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        <TriggerFields
          trigger={rule.trigger}
          rules={[...rules, rule]}
          serverId={places?.serverId}
          errors={errorsUnder(errors, 'trigger')}
          onChange={(trigger) => setRule((r) => ({ ...r, trigger }))}
        />
      </Part>
      <Part title="O bot vai">
        <ul className="flex flex-col gap-3">
          {rule.actions.map((action, i) => (
            <ActionCard
              key={`${i}-${action.type}`}
              bot={bot}
              action={action}
              trigger={rule.trigger}
              places={places}
              context={context}
              errors={errorsUnder(errors, `actions[${i}]`)}
              onChange={(next) => putAction(i, next)}
              onRemove={rule.actions.length > 1 ? () => putAction(i, null) : undefined}
            />
          ))}
        </ul>
        <AddAction rule={rule} onAdd={(type) => setRule((r) => ({ ...r, actions: [...r.actions, newAction(type, places)] }))} />
      </Part>
      <Part title="Mais opções">
        <ConditionsFields
          rule={rule}
          places={places}
          errors={errorsUnder(errors, 'conditions')}
          onChange={(conditions) => setRule((r) => ({ ...r, conditions }))}
        />
        <TextField
          label="Nome da regra (opcional)"
          value={rule.name}
          maxLength={80}
          hint="Só você vê, para se achar na lista."
          error={errors.name}
          onChange={(name) => setRule((r) => ({ ...r, name }))}
        />
      </Part>
      <Part title="Testar">
        <TryPanel botId={bot.id} rule={rule} place={place} />
      </Part>
      <NeedsNotice rules={[rule]} place={place} />
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 border-t border-subtle bg-surface px-1 py-3">
        {messages.length > 0 && (
          <p role="alert" className="text-ds-sm text-danger">
            {messages.length === 1 ? messages[0] : `Corrija os ${messages.length} campos marcados.`}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button loading={saving} disabled={!dirty} onClick={() => onSave(rule)}>
            {isNew ? 'Criar regra' : 'Salvar regra'}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      </div>
    </div>
  )
}
