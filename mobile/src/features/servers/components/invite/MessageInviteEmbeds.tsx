import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { memo, useEffect, useMemo } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { API_BASE_URL } from '../../../../shared/lib/config'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Button } from '../../../../shared/ui/Button'
import { useAuthStore } from '../../../auth/store/authStore'
import { inviteCodesIn } from '../../lib/inviteEmbeds'
import { inviteEmbedView } from '../../lib/inviteEmbedView'
import { useInvitePreviewCache } from '../../store/invitePreviewCacheStore'
import { useSelectedServerStore } from '../../store/selectedServerStore'
import { useServersStore } from '../../store/serversStore'
import { InviteCounts } from './InviteCounts'

/** Cartão do servidor de um convite: nome, online/membros e Entrar (ou Ir para o servidor), como no desktop. */
export function ServerInviteEmbed({ code, isMine }: { code: string; isMine: boolean }) {
  const router = useRouter()
  const entry = useInvitePreviewCache((s) => s.entries[code])
  const servers = useServersStore((s) => s.servers)
  const myServerIds = useMemo(() => servers.map((s) => s.id), [servers])
  useEffect(() => useInvitePreviewCache.getState().ensure(code), [code])

  const view = inviteEmbedView(entry, isMine, myServerIds)
  if (view.kind === 'loading') {
    return (
      <View accessibilityLabel="Carregando convite" style={[styles.card, styles.loading]}>
        <ActivityIndicator color={colors.textMuted} />
      </View>
    )
  }
  if (view.kind === 'invalid') {
    return (
      <View style={[styles.card, styles.row]}>
        <View style={styles.badIcon}>
          <Ionicons name="mail-outline" size={20} color={colors.textDanger} />
        </View>
        <View style={styles.texts}>
          <Text style={styles.bad}>Convite inválido</Text>
          <Text style={styles.hint}>{view.hint}</Text>
        </View>
      </View>
    )
  }
  const { preview } = view
  const act = (): void => {
    if (view.action === 'open' && preview.server_id) {
      useSelectedServerStore.getState().select(preview.server_id)
      router.dismissTo('/')
    } else router.push({ pathname: '/convite/[code]', params: { code } })
  }
  return (
    <View accessibilityLabel={view.title} style={styles.card}>
      <Text style={styles.title}>{view.title}</Text>
      <View style={styles.row}>
        <Avatar name={preview.name} uri={preview.icon_url} size={48} square />
        <View style={styles.texts}>
          <Text style={styles.name} numberOfLines={1}>
            {preview.name}
          </Text>
          <InviteCounts preview={preview} />
        </View>
      </View>
      <Button title={view.action === 'open' ? 'Ir para o servidor' : 'Entrar'} onPress={act} />
    </View>
  )
}

/** Os cartões dos links de convite nossos no texto da mensagem (o link continua no texto). */
function MessageInviteEmbedsBase({ content, authorId }: { content: string; authorId: string }) {
  const isMine = useAuthStore((s) => s.user?.id === authorId)
  const codes = useMemo(() => inviteCodesIn(content, [API_BASE_URL]), [content])
  if (codes.length === 0) return null
  return (
    <>
      {codes.map((code) => (
        <ServerInviteEmbed key={code} code={code} isMine={isMine} />
      ))}
    </>
  )
}

export const MessageInviteEmbeds = memo(MessageInviteEmbedsBase)

const styles = StyleSheet.create({
  card: { marginTop: spacing.xs, maxWidth: 400, gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSecondary },
  loading: { minHeight: 96, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  badIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  bad: { color: colors.textDanger, fontSize: fontSize.sm, fontWeight: '700' },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
