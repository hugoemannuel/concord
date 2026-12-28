import { StyleSheet, Text } from 'react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { colors } from '../../../../shared/theme/tokens'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { deleteCategory } from '../../api/categories'
import { deleteChannel } from '../../api/channels'
import { useServerSettingsAccess } from '../../hooks/useServerSettingsAccess'
import { deletionLoss } from '../../lib/channelDeletion'
import { channelTitle } from '../../lib/channelNames'
import { Perm } from '../../lib/permissions'
import { actionErrorMessage } from '../../lib/permissionErrors'
import { useChannelEditorStore, type ChannelEditorDialog } from '../../store/channelEditorStore'
import { useServersStore } from '../../store/serversStore'
import { CategoryFormSheet } from './CategoryFormSheet'
import { ChannelFormSheet } from './ChannelFormSheet'
import { InviteSheet } from '../invite/InviteSheet'
import { CategoryMenuSheet } from './CategoryMenuSheet'
import { ChannelMenuSheet } from './ChannelMenuSheet'

/** Apaga e recarrega os canais; o erro vira aviso. */
async function removeWith(action: Promise<void>, serverId: string, fallback: string, success?: string): Promise<void> {
  try {
    await action
    void useServersStore.getState().loadChannels(serverId)
    if (success) showToast(success)
  } catch (err) {
    showToast(actionErrorMessage(err, fallback), 'error')
  }
}

function DeleteDialogs({ dialog, close }: { dialog: ChannelEditorDialog; close: () => void }) {
  if (dialog.kind === 'delete-channel') {
    const { serverId, channel } = dialog
    return (
      <ConfirmSheet title="Deletar canal" confirmLabel="Deletar canal" onClose={close} onConfirm={() => removeWith(deleteChannel(serverId, channel.id), serverId, 'Falha ao deletar canal.', 'Canal deletado!')}>
        Tem certeza que deseja deletar o canal <Text style={styles.strong}>{channelTitle(channel)}</Text>? Esta ação não pode ser desfeita e apagará {channel.type === 'forum' ? 'todos os posts do fórum' : 'todas as mensagens do canal'}. {deletionLoss(channel)}
      </ConfirmSheet>
    )
  }
  if (dialog.kind === 'delete-category') {
    const { serverId, category } = dialog
    return (
      <ConfirmSheet title="Excluir categoria" confirmLabel="Excluir categoria" onClose={close} onConfirm={() => removeWith(deleteCategory(serverId, category.id), serverId, 'Não foi possível alterar as categorias.')}>
        Os canais de <Text style={styles.strong}>{category.name}</Text> ficam soltos no topo da lista. Nenhum canal é apagado, e os privados continuam privados.
      </ConfirmSheet>
    )
  }
  return null
}

function Dialog({ dialog, close }: { dialog: ChannelEditorDialog; close: () => void }) {
  const access = useServerSettingsAccess(dialog.serverId)
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === dialog.serverId)?.name ?? '')
  switch (dialog.kind) {
    case 'channel-menu':
      return <ChannelMenuSheet serverId={dialog.serverId} channel={dialog.channel} />
    case 'invite':
      return <InviteSheet serverId={dialog.serverId} serverName={serverName} onClose={close} />
    case 'category-menu':
      return <CategoryMenuSheet serverId={dialog.serverId} category={dialog.category} canManage={access.can(Perm.MANAGE_CHANNELS)} canManageRoles={access.can(Perm.MANAGE_ROLES)} />
    case 'create-channel':
      return <ChannelFormSheet serverId={dialog.serverId} editing={null} categoryId={dialog.categoryId} type={dialog.type} onClose={close} />
    case 'edit-channel':
      return <ChannelFormSheet serverId={dialog.serverId} editing={dialog.channel} onClose={close} />
    case 'create-category':
      return <CategoryFormSheet serverId={dialog.serverId} canManageRoles={access.can(Perm.MANAGE_ROLES)} onClose={close} />
    case 'edit-category':
      return <CategoryFormSheet serverId={dialog.serverId} category={dialog.category} canManageRoles={access.can(Perm.MANAGE_ROLES)} onClose={close} />
    default:
      return <DeleteDialogs dialog={dialog} close={close} />
  }
}

/** Os menus, formulários e confirmações de canal e categoria (um aberto por vez). */
export function ChannelEditorHost() {
  const dialog = useChannelEditorStore((s) => s.dialog)
  const close = useChannelEditorStore((s) => s.close)
  return dialog ? <Dialog key={dialog.kind} dialog={dialog} close={close} /> : null
}

const styles = StyleSheet.create({ strong: { fontWeight: '700', color: colors.textStrong } })
