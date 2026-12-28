import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import type { BotRule, MatchKind, Trigger } from '../../api/rules'
import { buttonName, buttonsIn } from '../../lib/phrase'
import type { FieldErrors } from '../../lib/problems'
import { ChoiceField } from '../fields/ChoiceField'
import { EmojiField } from '../fields/EmojiField'
import { TextField } from '../fields/TextField'
import { Notice } from '../Notice'
import { CommandFields } from './CommandFields'
import { ScheduleFields } from './ScheduleFields'

interface TriggerProps {
  trigger: Trigger
  /** As outras regras: de onde vêm os botões. */
  rules: BotRule[]
  serverId?: string
  errors: FieldErrors
  onChange: (trigger: Trigger) => void
}

const MATCHES: { value: MatchKind; label: string }[] = [
  { value: 'contains', label: 'Tiver esta palavra ou frase' },
  { value: 'equals', label: 'For exatamente isto' },
  { value: 'starts_with', label: 'Começar com isto' }
]

function MessageFields({ trigger, errors, onChange }: TriggerProps) {
  return (
    <View style={styles.fields}>
      <ChoiceField label="Quando a mensagem" value={trigger.match ?? 'contains'} options={MATCHES} onChange={(match) => onChange({ ...trigger, match: match as MatchKind })} />
      <TextField label="Palavra ou frase" value={trigger.text ?? ''} maxLength={200} placeholder="ex.: bom dia" hint="Maiúsculas e acentos não fazem diferença." error={errors.text} onChange={(text) => onChange({ ...trigger, text })} />
    </View>
  )
}

function ButtonField({ trigger, rules, errors, onChange }: TriggerProps) {
  const buttons = buttonsIn(rules)
  if (buttons.length === 0) return <Notice text="O bot ainda não tem botões. Crie antes uma regra que mande uma mensagem e ponha um botão nela." />
  const known = buttons.some((b) => b.custom_id === trigger.custom_id)
  const placeholder = trigger.custom_id ? 'Um botão que não existe mais' : 'Escolha um botão'
  return (
    <ChoiceField
      label="Botão"
      value={known ? (trigger.custom_id ?? null) : null}
      placeholder={placeholder}
      options={buttons.map((b) => ({ value: b.custom_id ?? '', label: buttonName(rules, b.custom_id) }))}
      error={errors.custom_id}
      onChange={(custom_id) => onChange({ ...trigger, custom_id })}
    />
  )
}

function ReactionFields({ trigger, serverId, errors, onChange }: TriggerProps) {
  return (
    <View style={styles.fields}>
      <EmojiField label="Emoji" value={trigger.emoji ?? ''} serverId={serverId} error={errors.emoji} onChange={(emoji) => onChange({ ...trigger, emoji })} />
      {trigger.message_id ? (
        <>
          <Text style={styles.hint}>Vale só numa mensagem escolhida por quem escreveu a regra.</Text>
          <Button title="Valer em todas" variant="secondary" onPress={() => onChange({ ...trigger, message_id: undefined })} />
        </>
      ) : null}
    </View>
  )
}

/** Os detalhes do gatilho; os que não têm detalhe não mostram nada. */
export function TriggerFields(props: TriggerProps) {
  switch (props.trigger.type) {
    case 'command':
      return <CommandFields {...props} />
    case 'message':
      return <MessageFields {...props} />
    case 'button':
      return <ButtonField {...props} />
    case 'schedule':
      return <ScheduleFields {...props} />
    case 'reaction':
      return <ReactionFields {...props} />
    default:
      return null
  }
}

const styles = StyleSheet.create({
  fields: { gap: spacing.md },
  hint: { color: colors.textMuted, fontSize: fontSize.sm }
})
