import type { RichPart } from '../../lib/linkify'
import { mentionChipText, type MentionLabels } from '../../lib/mentions'
import MentionChip from '../MentionChip'
import RoleMentionChip from '../RoleMentionChip'
import SafeLink from './SafeLink'
import MessageCustomEmoji from '../../../emojis/components/MessageCustomEmoji'

export type EmojiSize = 'jumbo' | 'inline'

/**
 * Pedaços do texto já quebrados pelo `messageParts`: links clicáveis, emojis
 * personalizados e menções em chip. O chip mostra o nome da pessoa
 * (`mentionLabels`), não o @nick.
 */
export default function RichTextParts({
  parts,
  mentionLabels,
  emojiSize
}: {
  parts: RichPart[]
  mentionLabels?: MentionLabels
  emojiSize: EmojiSize
}): React.JSX.Element {
  return (
    <>
      {parts.map((part, i) =>
        part.href ? (
          <SafeLink key={i} href={part.href}>
            {part.text}
          </SafeLink>
        ) : part.emoji ? (
          <MessageCustomEmoji key={i} id={part.emoji.id} name={part.emoji.name} size={emojiSize} />
        ) : part.role ? (
          <RoleMentionChip key={i} roleId={part.role} text={part.text} />
        ) : part.mention ? (
          <MentionChip
            key={i}
            mention={part.mention}
            displayText={mentionChipText(part, mentionLabels)}
          />
        ) : (
          part.text
        )
      )}
    </>
  )
}
