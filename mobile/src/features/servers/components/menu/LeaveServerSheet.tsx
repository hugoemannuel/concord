import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { COMING_BACK } from '../../../oficial/lib/officialCopy'
import { deleteServer, leaveServer, type Server } from '../../api/servers'
import { useServersStore } from '../../store/serversStore'

interface LeaveProps {
  server: Server
  onClose: () => void
}

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback)

/** Sair ou apagar deu certo: some da lista (a tela volta ao primeiro servidor ou às DMs). */
async function removeAfter(action: Promise<void>, server: Server, fallback: string, success?: string): Promise<void> {
  try {
    await action
    useServersStore.getState().removeServer(server.id)
    if (success) showToast(success)
  } catch (err) {
    showToast(errorText(err, fallback), 'error')
  }
}

export function LeaveServerSheet({ server, onClose }: LeaveProps) {
  return (
    <ConfirmSheet title={`Sair de ${server.name}`} confirmLabel="Sair do servidor" onClose={onClose} onConfirm={() => removeAfter(leaveServer(server.id), server, 'Não foi possível sair do servidor.')}>
      Você sai de <Text style={styles.strong}>{server.name}</Text>
      {server.official ? `. ${COMING_BACK}` : ' e só volta com um novo convite.'}
    </ConfirmSheet>
  )
}

export function DeleteServerSheet({ server, onClose }: LeaveProps) {
  return (
    <ConfirmSheet title="Deletar servidor" confirmLabel="Deletar servidor" onClose={onClose} onConfirm={() => removeAfter(deleteServer(server.id), server, 'Falha ao deletar servidor.', 'Servidor deletado!')}>
      Tem certeza que deseja deletar o servidor <Text style={styles.strong}>{server.name}</Text>? Todos os canais e mensagens serão apagados e todos os membros serão removidos. Esta ação não pode ser desfeita.
    </ConfirmSheet>
  )
}

const styles = StyleSheet.create({
  strong: { fontWeight: '700', color: colors.textStrong }
})
