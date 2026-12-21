import { useRouter } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { MenuItem as Item, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useCanReviewWelcome } from '../../../boasvindas/hooks/useCanReviewWelcome'
import { useBoasVindasStore } from '../../../boasvindas/store/boasVindasStore'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { deleteServer, leaveServer, type Server } from '../../api/servers'
import { useServerAccess } from '../../hooks/useServerAccess'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { appServerSections } from '../../lib/appServerSettings'
import { nicknameNames } from '../../lib/memberSettings'
import { serverDisplayName } from '../../lib/serverNames'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { NicknameSheet } from '../moderation/NicknameSheet'
import { Perm } from '../../lib/permissions'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServersStore } from '../../store/serversStore'
import { InviteSheet } from '../invite/InviteSheet'

type Panel = 'menu' | 'invite' | 'leave' | 'delete' | 'nickname'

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

/** Reler as regras e trocar as respostas das boas-vindas; some se o servidor não tem o que rever. */
function ReviewWelcomeItem({ serverId, onPicked }: { serverId: string; onPicked: () => void }) {
  if (!useCanReviewWelcome(serverId)) return null
  const open = (): void => {
    onPicked()
    useBoasVindasStore.getState().openReview(serverId)
  }
  return <Item icon="flag-outline" label="Regras e respostas" onPress={open} />
}

/** O menu do nome do servidor (o ServerHeaderMenu do desktop): convidar, notificações, sair ou deletar. */
export function ServerMenuSheet({ server, onClose }: { server: Server; onClose: () => void }) {
  const [panel, setPanel] = useState<Panel>('menu')
  const { isOwner, canInvite } = useServerAccess(server.id)
  const router = useRouter()
  const access = useServerSettingsAccess(server.id)
  const meId = useAuthStore((s) => s.user?.id)
  const me = useServerMembersStore((s) => s.byServer[server.id]?.find((m) => m.user_id === meId))
  const hasSettings = appServerSections(access.perms, access.isOwner).length > 0
  const canNickname = Boolean(me && meId && access.canChangeNickname(meId))
  if (panel === 'nickname' && me) {
    const name = serverDisplayName(me, me)
    return <NicknameSheet target={{ serverId: server.id, userId: me.user_id, name, ...nicknameNames(me, name), self: true }} onClose={onClose} />
  }
  if (panel === 'invite') return <InviteSheet serverId={server.id} serverName={server.name} onClose={onClose} />
  if (panel === 'leave') {
    return (
      <ConfirmSheet title={`Sair de ${server.name}`} confirmLabel="Sair do servidor" onClose={onClose} onConfirm={() => removeAfter(leaveServer(server.id), server, 'Não foi possível sair do servidor.')}>
        Você sai de <Text style={styles.strong}>{server.name}</Text> e só volta com um novo convite.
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
  const canManageChannels = access.can(Perm.MANAGE_CHANNELS)
  const openEditor = (dialog: Parameters<ReturnType<typeof useChannelEditorStore.getState>['open']>[0]): void => {
    onClose()
    useChannelEditorStore.getState().open(dialog)
  }
  const openSettings = (): void => {
    onClose()
    router.push(`/servidor/${server.id}/configuracoes`)
  }
  const notifications = (): void => {
    onClose()
    useNotifySettingsStore.getState().openModal({ serverId: server.id, name: server.name })
  }
  return (
    <ModalSheet title={server.name} onClose={onClose}>
      <MenuList>
        {canInvite ? <Item icon="person-add-outline" label="Convidar pessoas" tone="brand" onPress={() => setPanel('invite')} /> : null}
        {canManageChannels ? <Item icon="add" label="Criar canal" onPress={() => openEditor({ kind: 'create-channel', serverId: server.id })} /> : null}
        {canManageChannels ? <Item icon="folder-outline" label="Criar categoria" onPress={() => openEditor({ kind: 'create-category', serverId: server.id })} /> : null}
        {canNickname ? <Item icon="pencil-outline" label="Alterar apelido" onPress={() => setPanel('nickname')} /> : null}
        <ReviewWelcomeItem serverId={server.id} onPicked={onClose} />
        <Item icon="notifications-outline" label="Notificações do servidor" onPress={notifications} />
        {hasSettings ? <Item icon="settings-outline" label="Configurações do servidor" onPress={openSettings} /> : null}
        {isOwner ? <Item icon="trash-outline" label="Deletar servidor" tone="danger" onPress={() => setPanel('delete')} /> : <Item icon="exit-outline" label="Sair do servidor" tone="danger" onPress={() => setPanel('leave')} />}
      </MenuList>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  strong: { fontWeight: '700', color: colors.textStrong }
})
