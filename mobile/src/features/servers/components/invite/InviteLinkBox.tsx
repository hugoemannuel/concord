import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { Pressable, Share, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { getInviteCode, rotateInviteCode } from '../../api/servers'
import { useServerAccess } from '../../hooks/useServerAccess'
import { inviteLink } from '../../lib/inviteLink'
import { useInviteCodeStore } from '../../store/inviteCodeStore'

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback)

/** Busca o código do servidor (o link de convite) e guarda no store. */
function useInviteCode(serverId: string): string | null {
  const code = useInviteCodeStore((s) => s.codes[serverId] ?? null)
  useEffect(() => {
    let cancelled = false
    getInviteCode(serverId)
      .then(({ code: fresh }) => !cancelled && useInviteCodeStore.getState().set(serverId, fresh))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [serverId])
  return code
}

/** Link de convite do servidor (o InviteCodeBox do desktop): copiar, compartilhar e gerar um novo. */
export function InviteLinkBox({ serverId }: { serverId: string }) {
  const code = useInviteCode(serverId)
  const { canManageServer } = useServerAccess(serverId)
  const [confirmReset, setConfirmReset] = useState(false)
  const link = code ? inviteLink(code) : null

  const copy = (): void => {
    if (!link) return
    Clipboard.setStringAsync(link)
      .then(() => showToast('Link copiado!'))
      .catch(() => showToast('Não foi possível copiar.', 'error'))
  }
  const share = (): void => {
    if (link) void Share.share({ message: link }).catch(() => {})
  }
  const reset = async (): Promise<void> => {
    try {
      const { code: fresh } = await rotateInviteCode(serverId)
      useInviteCodeStore.getState().set(serverId, fresh)
      showToast('Link novo gerado. O anterior não funciona mais.')
    } catch (err) {
      showToast(errorText(err, 'Não foi possível gerar um link novo.'), 'error')
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Link de convite</Text>
      <Text selectable accessibilityLabel={link ? 'Link de convite' : 'Gerando link…'} style={styles.link} numberOfLines={1}>
        {link ?? 'Gerando link…'}
      </Text>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button title="Copiar" onPress={copy} disabled={!link} />
        </View>
        <View style={styles.action}>
          <Button title="Compartilhar" variant="secondary" onPress={share} disabled={!link} />
        </View>
      </View>
      <Text style={styles.hint}>
        Mande para seus amigos: o link abre no navegador ou no app. Também dá para colar o link (ou o código <Text style={styles.code}>{code ?? '········'}</Text>) em{' '}
        <Text style={styles.strong}>+ › Entrar com código</Text>.
      </Text>
      {canManageServer ? (
        <>
          <Pressable accessibilityRole="button" disabled={!code} onPress={() => setConfirmReset(true)} style={({ pressed }) => [styles.resetBtn, !code && styles.off, pressed && styles.pressed]}>
            <Text style={styles.reset}>Gerar novo link</Text>
          </Pressable>
          {confirmReset ? (
            <ConfirmSheet title="Gerar novo link?" confirmLabel="Gerar novo link" onConfirm={reset} onClose={() => setConfirmReset(false)}>
              O link atual para de funcionar na hora: quem ainda não entrou vai precisar do link novo. Quem já está no servidor continua nele.
            </ConfirmSheet>
          ) : null}
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.05) },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  link: { color: colors.textStrong, fontSize: fontSize.sm, fontFamily: 'monospace', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  code: { fontFamily: 'monospace', color: colors.textSecondary },
  strong: { fontWeight: '700', color: colors.textNormal },
  resetBtn: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
  reset: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '500' },
  off: { opacity: 0.5 },
  pressed: { opacity: 0.7 }
})
