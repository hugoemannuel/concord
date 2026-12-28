import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { Bot } from '../../../bots/api/bots'
import type { RuleAction, Trigger } from '../../api/rules'
import { actionLabel, canWhisper, isAnswer } from '../../lib/catalog'
import type { Places } from '../../lib/places'
import { isMessage, type PreviewContext } from '../../lib/preview'
import type { FieldErrors } from '../../lib/problems'
import { variablesFor } from '../../lib/variables'
import { FieldNotes } from '../fields/FieldNotes'
import { MessagePreview } from '../message/MessagePreview'
import { ActionBody } from './ActionBody'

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
  preview: { gap: spacing.xs },
  previewTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }
})
