import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { banMember } from '../../api/servers'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useServerMembersStore } from '../../store/serverMembersStore'
import type { ModerationTarget } from './moderationTarget'

const MAX_REASON = 512

/** "Banir {nome}", com o motivo opcional (só quem gerencia o servidor vê). */
export function BanSheet({ target, onClose }: { target: ModerationTarget; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    setBusy(true)
    try {
      await banMember(target.serverId, target.userId, reason.trim())
      useServerMembersStore.getState().removeMember(target.serverId, target.userId)
      showToast(`${target.name} foi banido(a) do servidor.`)
      onClose()
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível banir.'), 'error')
      setBusy(false)
    }
  }
  return (
    <ModalSheet title={`Banir ${target.name}`} onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>
        <Text style={styles.strong}>{target.name}</Text> sai do servidor e não consegue voltar, nem por convite nem pelo código, até ser desbanido(a) em Configurações do servidor › Banimentos.
      </Text>
      <Text style={styles.label}>Motivo (opcional)</Text>
      <TextInput
        accessibilityLabel="Motivo (opcional)"
        value={reason}
        onChangeText={setReason}
        maxLength={MAX_REASON}
        multiline
        placeholder="Só quem gerencia o servidor vê o motivo."
        placeholderTextColor={colors.textFaint}
        style={styles.input}
      />
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={busy} />
        <Button title={busy ? 'Banindo...' : 'Banir'} variant="danger" onPress={() => void submit()} disabled={busy} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { fontWeight: '700', color: colors.textStrong },
  label: { marginTop: spacing.md, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' },
  input: { minHeight: 80, textAlignVertical: 'top', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.md }
})
