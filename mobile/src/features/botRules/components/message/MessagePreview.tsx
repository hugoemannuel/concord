import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { API_BASE_URL } from '../../../../shared/lib/config'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { Bot } from '../../../bots/api/bots'
import { AuthorTag } from '../../../botMessages/components/AuthorTag'
import { BotButton, BotLink } from '../../../botMessages/components/BotButton'
import { EmbedCard } from '../../../botMessages/components/EmbedCard'
import { componentRows, type ComponentView } from '../../../botMessages/lib/componentView'
import { embedViews } from '../../../botMessages/lib/embedView'
import { MarkdownBlocks } from '../../../chat/components/markdown/MarkdownBlocks'
import { parseBlocks } from '../../../chat/lib/markdown/parseBlocks'
import type { RuleAction } from '../../api/rules'
import { previewOf, type PreviewContext } from '../../lib/preview'

const nothing = (): void => undefined
const TEXT = { everyone: null }

/** Só para ver: sem toque nem foco do leitor de tela. */
function DeadButtons({ rows }: { rows: ComponentView[][] }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.rows}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((view, j) => (view.kind === 'link' ? <BotLink key={j} view={view} /> : view.kind === 'button' ? <BotButton key={j} view={view} waiting={false} onPress={nothing} /> : null))}
        </View>
      ))}
    </View>
  )
}

interface MessagePreviewProps {
  bot: Pick<Bot, 'name' | 'avatar_url'>
  action: RuleAction
  context: PreviewContext
}

/** A mensagem como vai aparecer na conversa, com as mesmas peças do chat. */
export function MessagePreview({ bot, action, context }: MessagePreviewProps) {
  const message = useMemo(() => previewOf(action, context), [action, context])
  const blocks = useMemo(() => parseBlocks(message.content, { links: true }), [message.content])
  const rows = useMemo(() => componentRows(action.components), [action.components])
  const embeds = embedViews(message.embeds, API_BASE_URL)
  const empty = !message.content.trim() && embeds.length === 0
  return (
    <View accessibilityLabel="Prévia da mensagem" style={styles.box}>
      <Avatar name={bot.name} uri={bot.avatar_url} size={40} />
      <View style={styles.body}>
        <View style={styles.author}>
          <Text numberOfLines={1} style={styles.name}>
            {bot.name}
          </Text>
          <AuthorTag tag="BOT" />
        </View>
        {empty ? <Text style={styles.empty}>A mensagem aparece aqui enquanto você escreve.</Text> : <MarkdownBlocks blocks={blocks} opts={TEXT} />}
        {embeds.map((view, i) => (
          <EmbedCard key={i} view={view} />
        ))}
        {message.hasImage ? <Text style={styles.note}>A imagem do cartão aparece quando a mensagem sair.</Text> : null}
        {rows.length > 0 ? <DeadButtons rows={rows} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  body: { flex: 1, minWidth: 0, gap: spacing.xs },
  author: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  empty: { color: colors.textFaint, fontSize: fontSize.sm },
  note: { color: colors.textMuted, fontSize: fontSize.xs },
  rows: { marginTop: spacing.xs, gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }
})
