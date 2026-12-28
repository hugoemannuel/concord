import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { COMING_BACK } from '../../../oficial/lib/officialCopy'
import { ReportServerSheet } from '../../../reports/components/ReportServerSheet'
import { ServerLevelDetails } from '../../../serverlevel/components/ServerLevelDetails'
import { deleteServer, leaveServer, type Server } from '../../api/servers'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { nicknameNames } from '../../lib/memberSettings'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { NicknameSheet } from '../moderation/NicknameSheet'
import { useServersStore } from '../../store/serversStore'
import { InviteSheet } from '../invite/InviteSheet'
import { ServerMenuItems } from './ServerMenuItems'

export type Panel = 'menu' | 'level' | 'invite' | 'leave' | 'delete' | 'nickname' | 'report'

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

/** O menu do nome do servidor (o ServerHeaderMenu do desktop): convidar, notificações, denunciar, sair ou deletar. */
export function ServerMenuSheet({ server, onClose }: { server: Server; onClose: () => void }) {
  const [panel, setPanel] = useState<Panel>('menu')
  const access = useServerSettingsAccess(server.id)
  const meId = useAuthStore((s) => s.user?.id)
  const me = useServerMembersStore((s) => s.byServer[server.id]?.find((m) => m.user_id === meId))
  const canNickname = Boolean(me && meId && access.canChangeNickname(meId))
  if (panel === 'nickname' && me) {
    const name = serverDisplayName(me, me)
    return <NicknameSheet target={{ serverId: server.id, userId: me.user_id, name, ...nicknameNames(me, name), self: true }} onClose={onClose} />
  }
  if (panel === 'invite') return <InviteSheet serverId={server.id} serverName={server.name} onClose={onClose} />
  if (panel === 'report') return <ReportServerSheet server={server} onClose={onClose} />
  if (panel === 'level') {
    return (
      <ModalSheet title="Nível do servidor" onClose={onClose}>
        <ServerLevelDetails serverId={server.id} />
      </ModalSheet>
    )
  }
  if (panel === 'leave') {
    return (
      <ConfirmSheet title={`Sair de ${server.name}`} confirmLabel="Sair do servidor" onClose={onClose} onConfirm={() => removeAfter(leaveServer(server.id), server, 'Não foi possível sair do servidor.')}>
        Você sai de <Text style={styles.strong}>{server.name}</Text>
        {server.official ? `. ${COMING_BACK}` : ' e só volta com um novo convite.'}
      </ConfirmSheet>
    )
  }
  if (panel === 'delete') {
    return (
      <ConfirmSheet title="Deletar servidor" confirmLabel="Deletar servidor" onClose={onClose} onConfirm={() => removeAfter(deleteServer(server.id), server, 'Falha ao deletar servidor.', 'Servidor deletado!')}>
        Tem certeza que deseja deletar o servidor <Text style={styles.strong}>{server.name}</Text>? Todos os canais e mensagens serão apagados e todos os membros serão removidos. Esta ação não pode ser desfeita.
      </ConfirmSheet>
    )
  }
  return <ServerMenuItems server={server} canNickname={canNickname} onPanel={setPanel} onClose={onClose} />
}

const styles = StyleSheet.create({
  strong: { fontWeight: '700', color: colors.textStrong }
})
