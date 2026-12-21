import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { Banner } from '../../../../shared/ui/Banner'
import { Button } from '../../../../shared/ui/Button'
import { useAuthStore } from '../../../auth/store/authStore'
import type { InvitePreview } from '../../api/invites'
import { joinServerByCode } from '../../api/servers'
import { inviteErrorMessage } from '../../lib/invitePreview'
import { useInvitePreviewCache } from '../../store/invitePreviewCacheStore'
import { useServersStore } from '../../store/serversStore'
import { InviteBannerImage } from './InviteBannerImage'
import { InviteCounts } from './InviteCounts'

/** Entrar pelo convite: entra, recarrega a lista e abre o servidor; o erro fica na tela. */
function useInviteJoin(code: string, onJoined: (serverId: string) => void) {
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const accept = async (): Promise<void> => {
    setJoining(true)
    setError(null)
    try {
      const server = await joinServerByCode(code)
      await useServersStore.getState().load()
      showToast(`Você entrou em "${server.name}"!`)
      onJoined(server.id)
    } catch (err) {
      setError(inviteErrorMessage(err))
      setJoining(false)
    }
  }
  return { joining, error, accept }
}

function LinkButton({ title, onPress, disabled }: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.link, (pressed || disabled) && styles.dim]}>
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  )
}

function Actions({ code, preview, onOpen, onClose }: { code: string; preview: InvitePreview; onOpen: (serverId: string) => void; onClose: () => void }) {
  const me = useAuthStore((s) => s.user)
  const isMember = useServersStore((s) => preview.is_member ?? s.servers.some((sv) => sv.id === preview.server_id))
  const join = useInviteJoin(code, onOpen)
  if (isMember) {
    return (
      <View style={styles.actions}>
        <Text style={styles.member}>Você já está neste servidor</Text>
        <Button title="Abrir servidor" onPress={() => preview.server_id && onOpen(preview.server_id)} />
        <LinkButton title="Fechar" onPress={onClose} />
      </View>
    )
  }
  const myName = me?.display_name || me?.username || 'você'
  return (
    <View style={styles.actions}>
      {join.error ? <Banner message={join.error} /> : null}
      <Button title={join.joining ? 'Entrando...' : `Aceitar como ${myName}`} onPress={() => void join.accept()} disabled={join.joining} />
      <LinkButton title="Não, obrigado" onPress={onClose} disabled={join.joining} />
    </View>
  )
}

/** Convite aberto por link (salinha://convite/<código>) ou pelo "Entrar" do cartão: "Aceitar como <nome>". */
export function InviteScreen({ code, onOpen, onClose }: { code: string; onOpen: (serverId: string) => void; onClose: () => void }) {
  const entry = useInvitePreviewCache((s) => s.entries[code])
  useEffect(() => useInvitePreviewCache.getState().ensure(code), [code])
  if (!entry || entry.status === 'loading') {
    return (
      <View style={styles.screen} accessibilityLabel="Carregando convite">
        <ActivityIndicator color={colors.textMuted} size="large" />
      </View>
    )
  }
  if (entry.status === 'error') {
    return (
      <View style={styles.screen}>
        <Avatar name="?" size={64} square />
        <Text accessibilityRole="header" style={styles.title}>
          Convite indisponível
        </Text>
        <Text style={styles.text}>{entry.message}</Text>
        <View style={styles.actions}>
          <Button title="Fechar" variant="secondary" onPress={onClose} />
        </View>
      </View>
    )
  }
  const { preview } = entry
  return (
    <View style={styles.screen}>
      <InviteBannerImage code={code} />
      <Avatar name={preview.name} uri={preview.icon_url} size={96} square />
      <Text style={styles.text}>Você foi convidado(a) para entrar em</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {preview.name}
      </Text>
      <InviteCounts preview={preview} center />
      <Actions code={code} preview={preview} onOpen={onOpen} onClose={onClose} />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl, backgroundColor: colors.bgPrimary },
  title: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textNormal, fontSize: fontSize.sm, textAlign: 'center' },
  actions: { alignSelf: 'stretch', maxWidth: 420, width: '100%', marginTop: spacing.xl, gap: spacing.md, alignItems: 'stretch' },
  member: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '500', textAlign: 'center' },
  link: { alignSelf: 'center', minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md },
  linkText: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  dim: { opacity: 0.6 }
})
