import { StyleSheet, Text } from 'react-native'
import { colors, veil } from '../../../../shared/theme/tokens'
import { splitChannels } from '../../lib/channelLinks'
import { messageParts, type RichPart } from '../../lib/linkify'
import { mentionChipText } from '../../lib/mentions'
import { isEveryoneMention } from '../../lib/mentionUser'
import { InlineEmoji } from '../MessageText'
import { LinkText } from './LinkText'
import { useMessageTextInfo } from './messageTextContext'
import { useSpoilerHidden, type RichTextOptions } from './richTextOptions'

/** O chip de "@pessoa": tocar abre o perfil dela (@all e @here não são pessoas). */
function MentionChip({ part, opts }: { part: RichPart; opts: RichTextOptions }) {
  const open = useMessageTextInfo()?.openMention
  const text = mentionChipText(part, opts.mentionLabels)
  const nick = part.mention ?? ''
  if (!open || isEveryoneMention(nick)) return <Text style={styles.mention}>{text}</Text>
  return (
    <Text accessibilityRole="button" accessibilityLabel={`Ver perfil de ${text}`} onPress={() => open(nick)} style={styles.mention}>
      {text}
    </Text>
  )
}

/** Texto comum: o "#canal" que existe no servidor abre o canal. */
function PlainText({ text }: { text: string }) {
  const info = useMessageTextInfo()
  return (
    <>
      {splitChannels(text, info?.channels).map(({ text: piece, channel }, i) =>
        channel ? (
          <Text key={i} accessibilityRole="link" accessibilityLabel={`Abrir ${piece}`} onPress={() => info?.openChannel?.(channel)} style={styles.mention}>
            {piece}
          </Text>
        ) : (
          piece
        )
      )}
    </>
  )
}

function Part({ part, opts }: { part: RichPart; opts: RichTextOptions }) {
  if (part.href) return <LinkText href={part.href}>{part.text}</LinkText>
  if (part.emoji) return <InlineEmoji id={part.emoji.id} name={part.emoji.name} jumbo={opts.jumbo} />
  if (part.role) {
    const color = opts.roleColors?.[part.role]
    return <Text style={[styles.role, color ? { color } : null]}>{part.text}</Text>
  }
  if (part.mention) return <MentionChip part={part} opts={opts} />
  return <PlainText text={part.text} />
}

/**
 * Texto já quebrado pelo `messageParts` do desktop: links (abrem no navegador; só http/https passam), emojis
 * personalizados e menções em chip, que mostram o nome da pessoa e não o @nick.
 */
export function RichTextParts({ text, opts }: { text: string; opts: RichTextOptions }) {
  const hidden = useSpoilerHidden()
  if (hidden) return <>{text}</>
  return (
    <>
      {messageParts(text, opts.everyone, opts.mentionRoles).map((part, i) => (
        <Part key={i} part={part} opts={opts} />
      ))}
    </>
  )
}

const styles = StyleSheet.create({
  mention: { color: colors.textBrand, backgroundColor: 'rgba(88,101,242,0.3)', fontWeight: '500', borderRadius: 3 },
  role: { color: colors.textStrong, backgroundColor: veil(0.1), fontWeight: '500', borderRadius: 3 }
})
