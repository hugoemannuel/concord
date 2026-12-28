import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { Nameplate } from '../../../shared/ui/Nameplate'
import { ActivityLine } from '../../activity/components/ActivityLine'
import { PresenceDot } from '../../friends/components/PresenceDot'
import { StyledName } from '../../profile/components/name/StyledName'
import type { NameStyleSource } from '../../memberProfiles/lib/serverNameStyle'
import type { PresenceStatus } from '../../friends/lib/presenceStatus'
import { unreadLabel } from '../lib/unreadCounts'
import { UnreadBadge } from './UnreadBadge'

interface ConversationRowProps {
  title: string
  /** DM 1 a 1: o estilo do nome da pessoa. */
  titleStyle?: NameStyleSource
  subtitle?: string | null
  avatarUri?: string | null
  /** Moldura do avatar (#482). */
  decorationUrl?: string | null
  /** Faixa atrás da linha (#482, só na DM 1 a 1). */
  nameplateUrl?: string | null
  /** DM 1 a 1: o jogo ou a música da pessoa no lugar do subtítulo (quem chama lê a atividade). */
  activityUserId?: string
  /** Só nas DMs 1 a 1; o grupo não mostra bolinha. */
  presence?: PresenceStatus | 'none'
  /** Mensagens não lidas (selo vermelho à direita). */
  unread?: number
  /** O que o selo conta, se não forem mensagens ("2 pedidos de amizade"). */
  unreadText?: string
  /** Atalho (ex.: "Amigos"): mostra este ícone no lugar do avatar com a inicial. */
  icon?: keyof typeof Ionicons.glyphMap
  onPress: () => void
  /** Segurar: as opções da conversa. */
  onLongPress?: () => void
}

function Subtitle({ text }: { text?: string | null }) {
  if (!text) return null
  return (
    <Text style={styles.subtitle} numberOfLines={1}>
      {text}
    </Text>
  )
}

export function ConversationRow({ title, titleStyle, subtitle, avatarUri, decorationUrl, nameplateUrl, activityUserId, presence = 'none', unread = 0, unreadText = unreadLabel(unread), icon, onPress, onLongPress }: ConversationRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `${title}, ${unreadText}` : title}
      accessibilityHint={onLongPress ? 'Toque duas vezes e segure para ver as opções' : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Nameplate url={nameplateUrl} fade={colors.bgPrimary} />
      <View>
        {icon ? (
          <View style={styles.iconCircle}>
            <Ionicons name={icon} size={22} color={colors.white} />
          </View>
        ) : (
          <Avatar name={title} uri={avatarUri} size={40} decorationUrl={decorationUrl} />
        )}
        {presence !== 'none' ? (
          <View style={styles.dot}>
            <PresenceDot status={presence} />
          </View>
        ) : null}
      </View>
      <View style={styles.texts}>
        <StyledName name={title} {...titleStyle} style={styles.title} />
        {activityUserId ? <ActivityLine userId={activityUserId} fallback={<Subtitle text={subtitle} />} /> : <Subtitle text={subtitle} />}
      </View>
      <UnreadBadge count={unread} label={unreadText} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 56, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  iconCircle: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgAccent, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: -4, bottom: -4 },
  texts: { flex: 1, minHeight: MIN_TOUCH - 8, justifyContent: 'center' },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs }
})
