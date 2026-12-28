import { useRouter } from 'expo-router'
import { MenuItem as Item, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useCanReviewWelcome } from '../../../boasvindas/hooks/useCanReviewWelcome'
import { useBoasVindasStore } from '../../../boasvindas/store/boasVindasStore'
import { useEventAccess } from '../../../events/hooks/useEventAccess'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { usePublishMatchStore } from '../../../salinhasEmJogo/store/publishMatchStore'
import { ServerLevelCard } from '../../../serverlevel/components/ServerLevelCard'
import { useServerCardStore } from '../../../serverprofile/store/serverCardStore'
import type { Server } from '../../api/servers'
import { useServerAccess } from '../../hooks/useServerAccess'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { appServerSections } from '../../lib/appServerSettings'
import { Perm } from '../../lib/permissions'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { MarkServerReadItem } from './MarkReadItems'
import type { Panel } from './ServerMenuSheet'

/** Reler as regras e trocar as respostas das boas-vindas; some se o servidor não tem o que rever. */
function ReviewWelcomeItem({ serverId, onPicked }: { serverId: string; onPicked: () => void }) {
  if (!useCanReviewWelcome(serverId)) return null
  const open = (): void => {
    onPicked()
    useBoasVindasStore.getState().openReview(serverId)
  }
  return <Item icon="flag-outline" label="Regras e respostas" onPress={open} />
}

interface ServerMenuItemsProps {
  server: Server
  canNickname: boolean
  onPanel: (panel: Panel) => void
  onClose: () => void
}

/** Os itens do menu do servidor, conforme o que a pessoa pode fazer. */
export function ServerMenuItems({ server, canNickname, onPanel, onClose }: ServerMenuItemsProps) {
  const { isOwner, canInvite } = useServerAccess(server.id)
  const router = useRouter()
  const access = useServerSettingsAccess(server.id)
  const canConfigureEvents = useEventAccess(server.id)?.configure
  const hasSettings = appServerSections(access.perms, access.isOwner, canConfigureEvents).length > 0
  const canManageChannels = access.can(Perm.MANAGE_CHANNELS)
  const channels = useChannelEditorStore.getState()
  const and = (action: () => void) => () => {
    onClose()
    action()
  }
  return (
    <ModalSheet title={server.name} onClose={onClose}>
      <ServerLevelCard serverId={server.id} onOpen={() => onPanel('level')} />
      <MenuList>
        <MarkServerReadItem serverId={server.id} onDone={onClose} />
        {canInvite ? <Item icon="person-add-outline" label="Convidar pessoas" tone="brand" onPress={() => onPanel('invite')} /> : null}
        {canManageChannels ? <Item icon="add" label="Criar canal" onPress={and(() => channels.open({ kind: 'create-channel', serverId: server.id }))} /> : null}
        {canManageChannels ? <Item icon="folder-outline" label="Criar categoria" onPress={and(() => channels.open({ kind: 'create-category', serverId: server.id }))} /> : null}
        <Item icon="game-controller-outline" label="Publicar partida" onPress={and(() => usePublishMatchStore.getState().open(server.id))} />
        <Item icon="image-outline" label="Perfil do servidor" onPress={and(() => useServerCardStore.getState().open(server.id))} />
        <Item icon="person-circle-outline" label="Editar perfil do servidor" onPress={and(() => router.push(`/configuracoes/profiles?servidor=${server.id}`))} />
        {canNickname ? <Item icon="pencil-outline" label="Alterar apelido" onPress={() => onPanel('nickname')} /> : null}
        <ReviewWelcomeItem serverId={server.id} onPicked={onClose} />
        <Item icon="notifications-outline" label="Notificações do servidor" onPress={and(() => useNotifySettingsStore.getState().openModal({ serverId: server.id, name: server.name }))} />
        {hasSettings ? <Item icon="settings-outline" label="Configurações do servidor" onPress={and(() => router.push(`/servidor/${server.id}/configuracoes`))} /> : null}
        {isOwner ? null : <Item icon="flag-outline" label="Denunciar servidor" tone="danger" onPress={() => onPanel('report')} />}
        {isOwner ? <Item icon="trash-outline" label="Deletar servidor" tone="danger" onPress={() => onPanel('delete')} /> : <Item icon="exit-outline" label="Sair do servidor" tone="danger" onPress={() => onPanel('leave')} />}
      </MenuList>
    </ModalSheet>
  )
}
