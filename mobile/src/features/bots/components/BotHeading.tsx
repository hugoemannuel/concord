import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { AuthorTag } from '../../botMessages/components/AuthorTag'
import type { Bot, PublicBot } from '../api/bots'
import { botByline, botStatus, type BotStatus } from '../lib/listingView'

const TONE: Record<BotStatus['tone'], string> = { neutral: colors.textSecondary, warning: colors.textWarning, success: colors.textPositive, danger: colors.textDanger }

/** Privado, público, em análise, na vitrine… */
export function BotStatusChip({ bot }: { bot: Bot }) {
  const { label, tone } = botStatus(bot)
  return <Text style={[styles.chip, { color: TONE[tone] }]}>{label}</Text>
}

/** O time da Salinha conferiu este bot. */
function VerifiedTag() {
  return (
    <View accessible accessibilityLabel="Verificado" style={styles.verified}>
      <Ionicons name="checkmark-circle" size={14} color={colors.textPositive} />
      <Text style={styles.verifiedText}>Verificado</Text>
    </View>
  )
}

interface BotHeadingProps {
  bot: PublicBot
  /** A linha de baixo; sem ela, dono e servidores. */
  line?: string
  size?: number
  children?: ReactNode
}

/** Foto, nome, selos e uma linha embaixo: o topo de todo cartão de bot. */
export function BotHeading({ bot, line, size = 40, children }: BotHeadingProps) {
  return (
    <View style={styles.row}>
      <Avatar name={bot.name} uri={bot.avatar_url} size={size} />
      <View style={styles.texts}>
        <View style={styles.nameLine}>
          <Text numberOfLines={1} style={styles.name}>
            {bot.name}
          </Text>
          <AuthorTag tag="BOT" />
          {bot.verified ? <VerifiedTag /> : null}
        </View>
        <Text numberOfLines={2} style={styles.line}>
          {line ?? botByline(bot)}
        </Text>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: 2 },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  line: { color: colors.textMuted, fontSize: fontSize.xs },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  verifiedText: { color: colors.textPositive, fontSize: fontSize.xs, fontWeight: '600' },
  chip: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)', fontSize: fontSize.xs, fontWeight: '600' }
})
