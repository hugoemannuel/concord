import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { authorNameOf } from '../../chat/hooks/useAuthorName'
import { messagePreview } from '../../chat/lib/messagePreview'
import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { PinnedMessage } from '../api/pins'
import { morePinsLabel } from '../lib/pins'

/** Barra com a última fixada no topo do canal: tocar pula até ela; "+N fixadas" abre a lista. */
export function PinnedMessageBar({ pins, nicknames, onJump, onOpenList }: { pins: PinnedMessage[]; nicknames?: Nicknames; onJump: (messageId: string) => void; onOpenList: () => void }) {
  const latest = pins[0]
  if (!latest) return null
  const more = morePinsLabel(pins.length)
  const author = authorNameOf(latest, nicknames)
  const preview = messagePreview(latest) || 'Mensagem fixada'
  return (
    <View style={styles.bar}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Mensagem fixada de ${author}: ${preview}`} accessibilityHint="Ir para a mensagem" onPress={() => onJump(latest.id)} style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <View style={styles.icon}>
          <Ionicons name="pin" size={14} color={colors.yellow} />
        </View>
        <Text style={styles.text} numberOfLines={1}>
          <Text style={styles.author}>{author}: </Text>
          {preview}
        </Text>
      </Pressable>
      {more ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${more}: ver todas`} onPress={onOpenList} hitSlop={6} style={styles.more}>
          <Text style={styles.moreText}>{more}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  main: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md },
  pressed: { backgroundColor: colors.bgAccent },
  icon: { width: 24, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(240,178,50,0.15)' },
  text: { flex: 1, color: colors.textSecondary, fontSize: fontSize.xs },
  author: { color: colors.textStrong, fontWeight: '700' },
  more: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radius.sm, backgroundColor: veil(0.05) },
  moreText: { color: colors.textMuted, fontSize: 11, fontWeight: '600' }
})
