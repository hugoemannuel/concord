import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { useOpenProfile } from '../../../profile/hooks/useOpenProfile'
import { Card, Tags } from '../../../team/components/kit/Blocks'
import type { Bot, PublicBot } from '../../api/bots'
import { permissionSummary } from '../../lib/botPermissions'
import { reviewNotes } from '../../lib/reviewPlan'
import { BotHeading } from '../BotHeading'

export type BotDecision = 'approved' | 'rejected'

interface BotReviewCardProps {
  bot: Bot | PublicBot
  /** Esperando o time (senão, já está na vitrine). */
  waiting: boolean
  onDecide: (decision: BotDecision) => void
}

/** Um bot da vitrine: o que ele é, o que pede, o que olhar antes e a decisão. */
export function BotReviewCard({ bot, waiting, onDecide }: BotReviewCardProps) {
  const openProfile = useOpenProfile()
  return (
    <Card>
      <BotHeading bot={bot} />
      <Text style={styles.text}>{bot.description}</Text>
      {bot.bio ? <Text style={styles.muted}>Bio: {bot.bio}</Text> : null}
      <Text style={styles.muted}>Pede: {permissionSummary(bot.default_permissions)}</Text>
      <Tags items={reviewNotes(bot)} tone="warning" />
      <View style={styles.actions}>
        {waiting ? <Button title="Aprovar" onPress={() => onDecide('approved')} /> : null}
        <Button title={waiting ? 'Recusar' : 'Tirar da vitrine'} variant="secondary" onPress={() => onDecide('rejected')} />
        <Button title="Ver o perfil" variant="secondary" onPress={() => openProfile(bot.id)} />
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
