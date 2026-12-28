import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { useAuthStore } from '../../../auth/store/authStore'
import type { Bot } from '../../../bots/api/bots'
import { BotScreenFrame } from '../../../bots/components/BotScreenFrame'
import type { ActionType, BotRule, TriggerType } from '../../api/rules'
import { useBackGuard } from '../../../bots/hooks/useBackGuard'
import type { BotPlace } from '../../hooks/useBotPlace'
import { useRecheck, useRuleDraft, type RuleDraft } from '../../hooks/useRuleDraft'
import { useScrollToError, type ErrorScroll } from '../../hooks/useScrollToError'
import { actionsFor, TRIGGERS } from '../../lib/catalog'
import { triggerPhrase } from '../../lib/phrase'
import type { PreviewContext } from '../../lib/preview'
import { errorsUnder, type FieldErrors } from '../../lib/problems'
import { ChoiceField } from '../fields/ChoiceField'
import { TextField } from '../fields/TextField'
import { ChoiceList } from '../list/ChoiceList'
import { NeedsNotice } from '../NeedsNotice'
import { TryPanel } from '../TryPanel'
import { ActionCard } from './ActionCard'
import { ConditionsFields } from './ConditionsFields'
import { Part } from './Part'
import { TriggerFields } from './TriggerFields'

/** Acrescentar mais uma ação: a lista só tem o que cabe. */
function AddAction({ rule, onAdd }: { rule: BotRule; onAdd: (type: ActionType) => void }) {
  const [open, setOpen] = useState(false)
  const options = actionsFor(rule.trigger.type, rule.actions.map((a) => a.type))
  if (options.length === 0) return null
  if (!open) return <Button title="Fazer mais uma coisa" variant="secondary" onPress={() => setOpen(true)} />
  const add = (type: ActionType): void => {
    onAdd(type)
    setOpen(false)
  }
  return <ChoiceList label="O que mais o bot faz" options={options.map((o) => ({ id: o.type, title: o.label, hint: o.hint }))} onPick={add} />
}

function usePreviewContext({ places }: BotPlace, rule: BotRule): PreviewContext {
  const user = useAuthStore((s) => s.user)
  const username = user?.username ?? 'voce'
  const displayName = user?.display_name || username
  const target = rule.actions.find((a) => a.channel_id)?.channel_id
  const channelName = (places?.channels.find((c) => c.id === target) ?? places?.channels[0])?.name ?? 'geral'
  const serverName = places?.serverName ?? 'seu servidor'
  return useMemo(() => ({ username, displayName, serverName, channelName }), [username, displayName, serverName, channelName])
}

interface PartsProps {
  bot: Bot
  draft: RuleDraft
  /** As outras regras do bot. */
  rules: BotRule[]
  place: BotPlace
  errors: FieldErrors
  scroll: ErrorScroll
}

function WhenPart({ draft: { rule, change, pickTrigger }, rules, place, errors, scroll }: PartsProps) {
  const all = [...rules, rule]
  return (
    <Part title={triggerPhrase(rule.trigger, all)} onLayout={scroll.place('trigger')}>
      <ChoiceField label="O que dispara" value={rule.trigger.type} options={TRIGGERS.map((t) => ({ value: t.type, label: t.label }))} onChange={(type) => pickTrigger(type as TriggerType)} />
      <TriggerFields trigger={rule.trigger} rules={all} serverId={place.places?.serverId} errors={errorsUnder(errors, 'trigger')} onChange={(trigger) => change({ trigger })} />
    </Part>
  )
}

function ActionsPart({ bot, draft: { rule, putAction, addAction }, place, errors, scroll }: PartsProps) {
  const context = usePreviewContext(place, rule)
  return (
    <Part title="O bot vai" onLayout={scroll.place('actions')}>
      {rule.actions.map((action, i) => (
        <ActionCard
          key={`${i}-${action.type}`}
          bot={bot}
          action={action}
          trigger={rule.trigger}
          places={place.places}
          context={context}
          errors={errorsUnder(errors, `actions[${i}]`)}
          onChange={(next) => putAction(i, next)}
          onRemove={rule.actions.length > 1 ? () => putAction(i, null) : undefined}
          onLayout={scroll.place(`actions[${i}]`)}
        />
      ))}
      <AddAction rule={rule} onAdd={addAction} />
    </Part>
  )
}

function OptionsPart({ draft: { rule, change }, place, errors, scroll }: PartsProps) {
  return (
    <Part title="Mais opções" onLayout={scroll.place('conditions')}>
      <ConditionsFields rule={rule} places={place.places} errors={errorsUnder(errors, 'conditions')} onChange={(conditions) => change({ conditions })} />
      <TextField label="Nome da regra (opcional)" value={rule.name} maxLength={80} hint="Só você vê, para se achar na lista." error={errors.name} onChange={(name) => change({ name })} />
    </Part>
  )
}

interface SaveFooterProps {
  errors: FieldErrors
  isNew: boolean
  dirty: boolean
  saving: boolean
  onSave: () => void
  onClose: () => void
}

/** O que corrigir e os botões de salvar, sempre à vista. */
function SaveFooter({ errors, isNew, dirty, saving, onSave, onClose }: SaveFooterProps) {
  const messages = [...new Set(Object.values(errors))]
  return (
    <>
      {messages.length > 0 ? (
        <Text accessibilityRole="alert" style={styles.problem}>
          {messages.length === 1 ? messages[0] : `Corrija os ${messages.length} campos marcados.`}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button title={dirty ? 'Descartar' : 'Voltar'} label={dirty ? 'Descartar e voltar' : 'Voltar às regras'} variant="secondary" disabled={saving} onPress={onClose} />
        </View>
        <View style={styles.button}>
          <Button title={isNew ? 'Criar regra' : 'Salvar regra'} loading={saving} disabled={!dirty} onPress={onSave} />
        </View>
      </View>
    </>
  )
}

export interface RuleFormProps {
  bot: Bot
  initial: BotRule
  /** Ainda não está no bot. */
  isNew: boolean
  /** As outras regras do bot. */
  rules: BotRule[]
  place: BotPlace
  errors: FieldErrors
  /** Quantas vezes o servidor já recusou: cada uma leva ao campo. */
  refusals: number
  saving: boolean
  onSave: (rule: BotRule) => void
  /** Confere sem salvar, para o erro sumir quando a pessoa corrige. Referência estável. */
  onRecheck: (rule: BotRule) => void
  onClose: () => void
}

/** Uma regra aberta: quando, o que o bot faz, limites, prévia e teste. */
export function RuleForm({ bot, initial, isNew, rules, place, errors, refusals, saving, onSave, onRecheck, onClose }: RuleFormProps) {
  const draft = useRuleDraft(initial, rules, place.places)
  const { rule } = draft
  const dirty = isNew || rule !== initial
  const back = useBackGuard(dirty, onClose)
  useRecheck(rule, Object.keys(errors).length > 0, onRecheck)
  const scroll = useScrollToError(errors, refusals)
  const parts: PartsProps = { bot, draft, rules, place, errors, scroll }
  return (
    <BotScreenFrame title={isNew ? 'Nova regra' : 'Editar regra'} onBack={back} scrollRef={scroll.ref} footer={<SaveFooter errors={errors} isNew={isNew} dirty={dirty} saving={saving} onSave={() => onSave(rule)} onClose={onClose} />}>
      {/* Enquanto salva, nada muda: o que se digitasse agora se perderia. */}
      <View pointerEvents={saving ? 'none' : 'auto'} style={styles.form}>
        <WhenPart {...parts} />
        <ActionsPart {...parts} />
        <OptionsPart {...parts} />
        <Part title="Testar">
          <TryPanel botId={bot.id} rule={rule} place={place} />
        </Part>
        <NeedsNotice rules={[rule]} place={place} />
      </View>
    </BotScreenFrame>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  problem: { color: colors.textDanger, fontSize: fontSize.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  button: { flex: 1 }
})
