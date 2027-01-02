import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { TextLink } from '../../../shared/ui/TextLink'
import { useAuthStore } from '../../auth/store/authStore'
import { ProfileEditorBody, type ServerProfileMode } from '../../settings/components/profile/ProfileEditorBody'
import { useMemberProfileEditor } from '../hooks/useMemberProfileEditor'
import { isOverridden, type MemberProfileField, type MemberProfileView } from '../lib/memberProfile'

/** O que há para apagar: campos mudados aqui ou um apelido que é da pessoa. */
const hasSomethingToRemove = (view: MemberProfileView): boolean => view.has_profile || Boolean(view.nickname && view.can_change_nickname)

const toastError = (error: string | null): void => {
  if (error) showToast(error, 'error')
}

/** Configurações → Perfis no modo servidor: os mesmos blocos, com o valor herdado até ser alterado. */
export function MemberProfileEditor({ serverId, serverName }: { serverId: string; serverName: string }) {
  const { noteMusic, editing, view, failed, reload, resetField, removeProfile } = useMemberProfileEditor(serverId)
  const globalDecoration = useAuthStore((s) => s.user?.avatar_decoration_id ?? null)
  const [removing, setRemoving] = useState(false)
  if (failed) return <LoadFailed text="Não foi possível carregar o perfil deste servidor." onRetry={reload} />
  if (!view) return <ActivityIndicator color={colors.textMuted} />
  const aside = (field: MemberProfileField) =>
    isOverridden(field, view) ? <TextLink title="Voltar ao padrão" onPress={() => void (editing.saving || resetField(field).then(toastError))} /> : <Text style={styles.inherited}>Herdado</Text>
  const mode: ServerProfileMode = {
    aside,
    removable: { avatar: Boolean(view.profile.avatar_url), banner: Boolean(view.profile.banner_url) },
    decoration: { own: view.profile.avatar_decoration_id ?? null, globalId: globalDecoration },
    nameLocked: !view.can_change_nickname,
    noteMusic
  }
  return (
    <View style={styles.editor}>
      <Text style={styles.text}>Este perfil só aparece em {serverName}. O que você não alterar continua igual ao perfil global.</Text>
      <ProfileEditorBody editing={editing} server={mode} />
      {hasSomethingToRemove(view) ? <Button title="Apagar perfil deste servidor" variant="secondary" onPress={() => setRemoving(true)} /> : null}
      {removing ? (
        <ConfirmSheet title="Apagar perfil deste servidor?" confirmLabel="Apagar perfil" onClose={() => setRemoving(false)} onConfirm={async () => toastError(await removeProfile())}>
          Em {serverName} você volta a aparecer com o perfil global. As imagens enviadas só para este servidor são apagadas.
        </ConfirmSheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  editor: { gap: spacing.lg },
  text: { color: colors.textSecondary, fontSize: fontSize.sm },
  inherited: { color: colors.textFaint, fontSize: fontSize.xs }
})
