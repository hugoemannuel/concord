import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { kickMember } from '../../api/servers'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useServerMembersStore } from '../../store/serverMembersStore'
import type { ModerationTarget } from './moderationTarget'

/** "Expulsar {nome}": sai do servidor, mas pode voltar com um novo convite. */
export function KickSheet({ target, onClose }: { target: ModerationTarget; onClose: () => void }) {
  const confirm = async (): Promise<void> => {
    try {
      await kickMember(target.serverId, target.userId)
      useServerMembersStore.getState().removeMember(target.serverId, target.userId)
      showToast(`${target.name} foi expulso(a) do servidor.`)
    } catch (err) {
      showToast(actionErrorMessage(err, 'Não foi possível expulsar.'), 'error')
    }
  }
  return (
    <ConfirmSheet title={`Expulsar ${target.name}`} confirmLabel="Expulsar" onConfirm={confirm} onClose={onClose}>
      <Text style={styles.strong}>{target.name}</Text> sai do servidor, mas pode voltar com um novo convite. Para impedir que volte, use <Text style={styles.strong}>Banir</Text>.
    </ConfirmSheet>
  )
}

const styles = StyleSheet.create({ strong: { fontWeight: '700', color: colors.textStrong } })
