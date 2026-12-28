import { StyleSheet, Text, View } from 'react-native'
import { colors, radius, spacing, veil } from '../../../../shared/theme/tokens'
import type { ServerArt, ServerTheme } from '../../api/serverProfile'
import { lookOfTheme } from '../../lib/lookOfTheme'
import { resolveArt } from '../../lib/serverArt'
import { ArtView } from '../ArtView'
import { BackdropArt } from '../ServerBackdrop'

/** A miniatura é umas quatro vezes menor que a tela: o desfoque encolhe junto. */
const BLUR_SCALE = 4

function PreviewChannels({ serverName, banner, ink, line }: { serverName: string; banner: ServerArt; ink: object | null; line: object | null }) {
  const art = resolveArt(banner)
  return (
    <View style={[styles.channels, line]}>
      <View style={[styles.header, line]}>
        {art ? <ArtView art={art} animate={false} style={StyleSheet.absoluteFill} /> : null}
        <Text numberOfLines={1} style={styles.server}>
          {serverName}
        </Text>
      </View>
      <Text numberOfLines={1} style={[styles.channel, styles.current, ink]}>
        # geral
      </Text>
      <Text numberOfLines={1} style={[styles.channel, ink]}>
        # jogos
      </Text>
    </View>
  )
}

function PreviewChat({ ink, line }: { ink: object | null; line: object | null }) {
  return (
    <View style={styles.chat}>
      <View style={styles.messages}>
        <Text style={styles.author}>
          Ana <Text style={styles.time}>agora</Text>
        </Text>
        <Text style={[styles.text, ink]}>Bora jogar hoje?</Text>
        <Text style={[styles.text, ink]}>Só se for agora!</Text>
      </View>
      <View style={styles.composer}>
        <Text numberOfLines={1} style={[styles.input, line]}>
          Conversar em #geral
        </Text>
        <Text style={styles.send}>Enviar</Text>
      </View>
    </View>
  )
}

/** O fundo do rascunho numa miniatura do app, com o banner no topo da lista de canais. */
export function LookPreview({ theme, banner, serverName }: { theme: ServerTheme; banner: ServerArt; serverName: string }) {
  const look = lookOfTheme(theme)
  const ink = look?.text ? { color: look.text } : null
  const line = look?.border ? { borderColor: look.border } : null
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Prévia do fundo no servidor" style={[styles.window, line]}>
      {look ? <BackdropArt look={look} blurScale={BLUR_SCALE} /> : null}
      <PreviewChannels serverName={serverName} banner={banner} ink={ink} line={line} />
      <PreviewChat ink={ink} line={line} />
    </View>
  )
}

const small = { fontSize: 12, lineHeight: 18 }

const styles = StyleSheet.create({
  window: { minHeight: 200, flexDirection: 'row', borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  channels: { width: '40%', borderRightWidth: 1, borderColor: colors.borderSubtle },
  header: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' },
  server: { ...small, color: colors.textStrong, fontWeight: '700' },
  channel: { ...small, color: colors.textSecondary, marginHorizontal: spacing.sm, marginTop: spacing.xs, paddingHorizontal: spacing.xs, paddingVertical: 2 },
  current: { fontWeight: '600', borderRadius: radius.sm, backgroundColor: veil(0.12) },
  chat: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: spacing.sm, padding: spacing.sm },
  messages: { gap: 2 },
  author: { ...small, color: colors.textStrong, fontWeight: '700' },
  time: { color: colors.textMuted, fontWeight: '400' },
  text: { ...small, color: colors.textNormal },
  composer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  input: { ...small, flex: 1, color: colors.textMuted, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgInput },
  send: { ...small, color: colors.white, fontWeight: '600', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.brand }
})
