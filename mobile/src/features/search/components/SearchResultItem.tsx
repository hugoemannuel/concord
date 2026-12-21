import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { timeLabel } from '../../chat/lib/dayLabel'
import { stripMarkdown } from '../../chat/lib/markdown/stripMarkdown'
import { messagePreview } from '../../chat/lib/messagePreview'
import type { SearchResult } from '../api/search'
import { highlightParts } from '../lib/searchResults'

/** Texto do resultado com os termos marcados; sem texto, a prévia (enquete, anexo…). */
function ResultBody({ result, terms }: { result: SearchResult; terms: string[] }) {
  if (!result.content) return <Text style={styles.body}>{messagePreview(result)}</Text>
  return (
    <Text style={styles.body} numberOfLines={6}>
      {highlightParts(stripMarkdown(result.content), terms).map((p, i) =>
        p.match ? (
          <Text key={i} style={styles.mark}>
            {p.text}
          </Text>
        ) : (
          p.text
        )
      )}
    </Text>
  )
}

/** Um resultado da busca: canal, autor, hora e o texto com os termos marcados; tocar vai até a mensagem. */
export function SearchResultItem({ result, terms, nickname, onOpen }: { result: SearchResult; terms: string[]; nickname?: string | null; onOpen: () => void }) {
  const name = nickname || result.author?.display_name || 'Usuário'
  const extra = result.content ? messagePreview({ ...result, content: '' }) : ''
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Ir para a mensagem" onPress={onOpen} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      {result.channel_name ? (
        <View style={styles.channel}>
          <Ionicons name={result.topic_parent_id ? 'chatbubbles-outline' : 'chatbox-outline'} size={12} color={colors.textMuted} />
          <Text style={styles.channelText}>{result.channel_name}</Text>
        </View>
      ) : null}
      <View style={styles.row}>
        <Avatar name={name} uri={result.author?.avatar_url} size={32} />
        <View style={styles.main}>
          <View style={styles.head}>
            <Text style={styles.author} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.time}>{timeLabel(result.created_at, new Date())}</Text>
          </View>
          <ResultBody result={result} terms={terms} />
          {extra ? <Text style={styles.extra}>{extra}</Text> : null}
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  pressed: { backgroundColor: colors.bgAccent },
  channel: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 6 },
  channelText: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  row: { flexDirection: 'row', gap: spacing.md },
  main: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  author: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  body: { marginTop: 2, color: colors.textNormal, fontSize: fontSize.sm },
  mark: { color: colors.yellow, backgroundColor: 'rgba(240,178,50,0.3)', borderRadius: 2 },
  extra: { marginTop: 4, color: colors.textMuted, fontSize: fontSize.xs }
})
