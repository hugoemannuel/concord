import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { transferOwnership } from '../../api/ownership'
import { transferErrorMessage } from '../../lib/ownershipTransfer'
import { useServersStore } from '../../store/serversStore'
import type { ModerationTarget } from './moderationTarget'

/** Confirma a transferência: depois dela, só o novo dono pode devolver. */
export function TransferOwnershipSheet({ target, onClose, onDone = onClose }: { target: ModerationTarget; onClose: () => void; /** Transferida (padrão: fecha). */ onDone?: () => void }) {
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === target.serverId)?.name ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const confirm = async (): Promise<void> => {
    setBusy(true)
    try {
      useServersStore.getState().replaceServer(await transferOwnership(target.serverId, target.userId))
      showToast(`${target.name} agora é dono de ${serverName}.`)
      onDone()
    } catch (err) {
      setError(transferErrorMessage(err))
      setBusy(false)
    }
  }
  return (
    <ModalSheet title="Transferir posse" onClose={busy ? undefined : onClose}>
      <Text style={styles.text}>
        Passar <Text style={styles.strong}>{serverName}</Text> para <Text style={styles.strong}>{target.name}</Text>? Você deixa de ser dono e só a nova pessoa dona pode devolver.
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title="Transferir" variant="danger" loading={busy} onPress={() => void confirm()} />
        <Button title="Cancelar" variant="secondary" disabled={busy} onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.md },
  strong: { color: colors.textStrong, fontWeight: '700' },
  error: { color: colors.textDanger, fontSize: fontSize.sm },
  actions: { gap: spacing.sm }
})
