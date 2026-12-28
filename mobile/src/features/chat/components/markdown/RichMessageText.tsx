import { useMemo, type ReactNode } from 'react'
import { View } from 'react-native'
import type { Message } from '../../api/messages'
import { authorTag } from '../../../botMessages/lib/richMessage'
import { isEmojiOnly, splitCustomEmojis } from '../../lib/emojiToken'
import { parseBlocks } from '../../lib/markdown/parseBlocks'
import { plainText } from '../../lib/markdown/stripMarkdown'
import type { MdBlock } from '../../lib/markdown/types'
import type { MentionLabels } from '../../lib/mentions'
import { MarkdownBlocks } from './MarkdownBlocks'
import { useMessageTextInfo } from './messageTextContext'
import type { RichTextOptions } from './richTextOptions'

interface RichMessageTextProps {
  message: Pick<Message, 'content' | 'mention_everyone' | 'mention_roles' | 'webhook_id' | 'author'>
  labels?: MentionLabels
  roleColors?: Record<string, string | undefined>
  /** O "(editada)", no fim do último bloco de texto. */
  suffix?: ReactNode
}

/** Só emojis personalizados e nenhuma formatação: saem grandes, como no Discord. */
function isJumbo(blocks: MdBlock[]): boolean {
  const plain = plainText(blocks)
  return plain !== null && isEmojiOnly(splitCustomEmojis(plain))
}

/** Texto da mensagem com o Markdown do desktop (o mesmo leitor), links, menções e emojis personalizados. */
export function RichMessageText({ message, labels, roleColors, suffix }: RichMessageTextProps) {
  // `[rótulo](link)` só vale no texto de bot e de webhook.
  const links = authorTag(message) !== null
  const blocks = useMemo(() => parseBlocks(message.content, { links }), [message.content, links])
  const textStyle = useMessageTextInfo()?.ink
  const opts = useMemo<RichTextOptions>(
    () => ({ everyone: message.mention_everyone ?? null, mentionRoles: message.mention_roles ?? undefined, mentionLabels: labels, roleColors, textStyle, jumbo: isJumbo(blocks) }),
    [message.mention_everyone, message.mention_roles, labels, roleColors, textStyle, blocks]
  )
  return (
    <View>
      <MarkdownBlocks blocks={blocks} opts={opts} suffix={suffix} />
    </View>
  )
}
