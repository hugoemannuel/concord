import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { Message } from '../api/messages'
import { timeLabel } from '../lib/dayLabel'
import { useMessageTextInfo } from './markdown/messageTextContext'
import { RichMessageText } from './markdown/RichMessageText'
import { RichTextParts } from './markdown/RichTextParts'

/** Alertas do servidor dos devs: texto completo, com links e o @all em chip. */
const ALERT_KIND = 'alert'

/** O texto do aviso, com "O servidor Fulano" em destaque. */
function NoticeText({ content, serverName }: { content: string; serverName: string }) {
  const marker = `O servidor ${serverName}`
  const at = content.indexOf(marker)
  const opts = { everyone: null }
  if (at < 0) {
    return (
      <Text style={styles.text}>
        <RichTextParts text={content} opts={opts} />
      </Text>
    )
  }
  return (
    <Text style={styles.text}>
      <RichTextParts text={content.slice(0, at)} opts={opts} />
      <Text style={styles.marker}>{marker}</Text>
      <RichTextParts text={content.slice(at + marker.length)} opts={opts} />
    </Text>
  )
}

/** Mensagem enviada pelo próprio servidor (aniversário, boas-vindas, alertas): sai com o nome dele, não de quem responde por ele. */
export function SystemMessage({ message, timeZone }: { message: Message; timeZone?: string }) {
  const info = useMessageTextInfo()
  const serverName = info?.serverName ?? 'Servidor'
  return (
    <View style={styles.card}>
      <View style={styles.icon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.initial}>{serverName.trim().charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.head}>
          <Text style={styles.name} numberOfLines={1}>
            {serverName}
          </Text>
          <Text style={styles.tag}>Servidor</Text>
          <Text style={styles.time}>{timeLabel(message.created_at, new Date(), timeZone)}</Text>
        </View>
        {message.system_kind === ALERT_KIND ? <RichMessageText message={message} labels={info?.labels} roleColors={info?.roleColors} /> : <NoticeText content={message.content} serverName={serverName} />}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, marginHorizontal: spacing.sm, marginVertical: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(240,178,50,0.2)', backgroundColor: 'rgba(240,178,50,0.1)' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.yellow },
  initial: { color: '#121214', fontSize: fontSize.md, fontWeight: '700' },
  body: { flex: 1 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, color: colors.textWarning, fontSize: fontSize.md, fontWeight: '600' },
  tag: { paddingHorizontal: 4, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: 'rgba(240,178,50,0.2)', color: colors.textWarning, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  time: { color: colors.textFaint, fontSize: fontSize.xs },
  text: { color: colors.textStrong, fontSize: fontSize.md, lineHeight: 22 },
  marker: { color: colors.textWarning, fontWeight: '600' }
})
