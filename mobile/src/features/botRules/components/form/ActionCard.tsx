import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { IconButton } from '../../../../shared/ui/IconButton'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { Bot } from '../../../bots/api/bots'
import type { RuleAction, Trigger } from '../../api/rules'
import { actionLabel, canWhisper, isAnswer } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import { isMessage, type PreviewContext } from '../../lib/preview'
import type { FieldErrors } from '../../lib/problems'
import { variablesFor, type Variable } from '../../lib/variables'
import { EmojiField } from '../fields/EmojiField'
import { FieldNotes } from '../fields/FieldNotes'
import { PlaceSelect } from '../fields/PlaceSelect'
import { TemplateField } from '../fields/TemplateField'
import { MessageEditor } from '../message/MessageEditor'
import { MessagePreview } from '../message/MessagePreview'

const MAX_PHRASES = 25

interface BodyProps {
  action: RuleAction
  places: Places | null
  variables: Variable[]
  errors: FieldErrors
  onChange: (patch: Partial<RuleAction>) => void
}

/** As frases do sorteio, uma por campo. */
function Phrases({ action, places, variables, errors, onChange }: BodyProps) {
  const options = action.options ?? []
  return (
    <>
      {options.map((text, i) => (
        <View key={i} style={styles.phrase}>
          <TemplateField label={`Frase ${i + 1}`} multiline={false} value={text} maxLength={2000} variables={variables} serverId={places?.serverId} error={errors[`options[${i}]`]} onChange={(next) => onChange({ options: options.map((o, n) => (n === i ? next : o)) })} />
          {options.length > 1 ? <Button title={`Tirar a frase ${i + 1}`} variant="secondary" onPress={() => onChange({ options: options.filter((_, n) => n !== i) })} /> : null}
        </View>
      ))}
      {options.length < MAX_PHRASES ? <Button title="Pôr outra frase" variant="secondary" onPress={() => onChange({ options: [...options, ''] })} /> : null}
    </>
  )
}

const Message = ({ places, ...props }: BodyProps) => <MessageEditor {...props} serverId={places?.serverId} />

function RoleBody({ action, places, errors, onChange }: BodyProps) {
  return <PlaceSelect label="Cargo" kind="role" options={places?.roles ?? []} value={action.role_id ?? ''} error={errors.role_id} onChange={(role_id) => onChange({ role_id })} />
}

function ActionBody(props: BodyProps) {
  const { action, places, errors, onChange } = props
  switch (action.type) {
    case 'send_message':
      return (
        <>
          <PlaceSelect label="Canal" kind="channel" options={places?.channels ?? []} value={action.channel_id ?? ''} error={errors.channel_id} onChange={(channel_id) => onChange({ channel_id })} />
          <Message {...props} />
        </>
      )
    case 'reply':
    case 'dm':
      return <Message {...props} />
    case 'random_reply':
      return <Phrases {...props} />
    case 'react':
      return <EmojiField label="Emoji" value={action.emoji ?? ''} serverId={places?.serverId} error={errors.emoji} onChange={(emoji) => onChange({ emoji })} />
    case 'add_role':
    case 'remove_role':
    case 'toggle_role':
      return <RoleBody {...props} />
    default:
      return null
  }
}

interface ActionCardProps {
  bot: Bot
  action: RuleAction
  trigger: Trigger
  places: Places | null
  context: PreviewContext
  errors: FieldErrors
  onChange: (action: RuleAction) => void
  /** Ausente: é a única, não dá para tirar. */
  onRemove?: () => void
  onLayout?: (e: LayoutChangeEvent) => void
}

/** Uma coisa que o bot faz, com os campos dela e a prévia da mensagem. */
export function ActionCard({ bot, action, trigger, places, context, errors, onChange, onRemove, onLayout }: ActionCardProps) {
  const patch = (change: Partial<RuleAction>): void => onChange({ ...action, ...change })
  const label = actionLabel(action.type)
  return (
    <View onLayout={onLayout} style={styles.card}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          {label}
        </Text>
        {onRemove ? <IconButton icon="trash-outline" danger label={`Tirar: ${label}`} onPress={onRemove} /> : null}
      </View>
      <FieldNotes error={errors.type} />
      <ActionBody action={action} places={places} variables={variablesFor(trigger)} errors={errors} onChange={patch} />
      {isAnswer(action.type) && canWhisper(trigger.type) ? <SwitchRow title="Só quem usou vê" description="A resposta some quando a pessoa sai da conversa." value={action.ephemeral ?? false} onChange={(ephemeral) => patch({ ephemeral })} /> : null}
      {isMessage(action) ? (
        <View style={styles.preview}>
          <Text style={styles.previewTitle}>Como vai sair</Text>
          <MessagePreview bot={bot} action={action} context={context} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.03) },
  header: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  phrase: { gap: spacing.xs },
  preview: { gap: spacing.xs },
  previewTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }
})
