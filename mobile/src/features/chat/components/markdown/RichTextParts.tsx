import { Linking, StyleSheet, Text } from 'react-native'
import { colors } from '../../../../shared/theme/tokens'
import { messageParts, type RichPart } from '../../lib/linkify'
import { mentionChipText } from '../../lib/mentions'
import { InlineEmoji } from '../MessageText'
import { useSpoilerHidden, type RichTextOptions } from './richTextOptions'

/** Host de verdade do link (o leitor de tela diz para onde vai). */
function hostOf(href: string): string {
  try {
    return new URL(href).host
  } catch {
    return href
  }
}

function Part({ part, opts }: { part: RichPart; opts: RichTextOptions }) {
  if (part.href) {
    const href = part.href
    return (
      <Text accessibilityRole="link" accessibilityHint={`Abre ${hostOf(href)} no navegador`} style={styles.link} onPress={() => void Linking.openURL(href).catch(() => {})}>
        {part.text}
      </Text>
    )
  }
  if (part.emoji) return <InlineEmoji id={part.emoji.id} name={part.emoji.name} />
  if (part.role) {
    const color = opts.roleColors?.[part.role]
    return <Text style={[styles.role, color ? { color } : null]}>{part.text}</Text>
  }
  if (part.mention) return <Text style={styles.mention}>{mentionChipText(part, opts.mentionLabels)}</Text>
  return <>{part.text}</>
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
  link: { color: colors.textLink },
  mention: { color: colors.textBrand, backgroundColor: 'rgba(88,101,242,0.3)', fontWeight: '500', borderRadius: 3 },
  role: { color: colors.textStrong, backgroundColor: 'rgba(255,255,255,0.1)', fontWeight: '500', borderRadius: 3 }
})
