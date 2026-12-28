import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import type { Channel } from '../../api/channels'
import { useChannelMenuContext } from '../../hooks/useChannelMenuContext'
import { useChannelMoves } from '../../hooks/useChannelMoves'
import { makePrimary, syncWithCategory } from '../../lib/channelActions'
import { channelMenuItems, hasChannelMenu, type ChannelMenuItem } from '../../lib/channelMenu'
import { channelTitle } from '../../lib/channelNames'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { MarkChannelReadItem, useChannelNews } from '../menu/MarkReadItems'
import { ChannelCategoryField, ChannelMoveItems, OrganizeItem } from './MoveItems'

const LOOK = {
  invite: { icon: 'person-add-outline', label: 'Convidar pessoas' },
  notifications: { icon: 'notifications-outline', label: 'Notificações do canal' },
  'make-primary': { icon: 'star-outline', label: 'Definir como principal' },
  edit: { icon: 'pencil-outline', label: 'Editar canal' },
  permissions: { icon: 'lock-closed-outline', label: 'Permissões' },
  delete: { icon: 'trash-outline', label: 'Deletar canal' }
} as const satisfies Record<ChannelMenuItem, { icon: string; label: string }>

/** Subir e descer entram aqui no meio, na ordem do desktop: antes de "Definir como principal". */
const BEFORE_MOVES: ChannelMenuItem[] = ['invite', 'notifications']

function useChannelMenuActions(serverId: string, channel: Channel): Record<ChannelMenuItem, () => void> {
  const { open, close } = useChannelEditorStore.getState()
  const router = useRouter()
  const and = (action: () => void) => () => {
    close()
    action()
  }
  return {
    invite: () => open({ kind: 'invite', serverId }),
    notifications: and(() => useNotifySettingsStore.getState().openModal({ serverId, channelId: channel.id, name: channel.name, kind: channel.type === 'forum' ? 'forum' : undefined })),
    'make-primary': and(() => void makePrimary(serverId, channel)),
    edit: () => open({ kind: 'edit-channel', serverId, channel }),
    permissions: and(() => router.push(`/servidor/${serverId}/permissoes/canal/${channel.id}`)),
    delete: () => open({ kind: 'delete-channel', serverId, channel })
  }
}

/** O canal que não segue a categoria: o aviso e, para quem pode, o botão de voltar a seguir. */
function SyncItem({ serverId, channel, canSync }: { serverId: string; channel: Channel; canSync: boolean }) {
  const unsynced = useChannelMoves(serverId)?.isUnsynced(channel.id) ?? false
  if (!unsynced) return null
  return (
    <>
      <Text style={styles.note}>Permissões próprias: este canal não segue a categoria.</Text>
      {canSync ? (
        <MenuList>
          <MenuItem
            icon="refresh"
            label="Sincronizar com a categoria"
            onPress={() => {
              useChannelEditorStore.getState().close()
              void syncWithCategory(serverId, channel.id)
            }}
          />
        </MenuList>
      ) : null}
    </>
  )
}

/** Segurar um canal na lista: o ChannelMenu do desktop. Sem nada para oferecer (voz de quem só entra, sem mensagem nova), não abre. */
export function ChannelMenuSheet({ serverId, channel }: { serverId: string; channel: Channel }) {
  const close = useChannelEditorStore((s) => s.close)
  const context = useChannelMenuContext(serverId, channel)
  const actions = useChannelMenuActions(serverId, channel)
  const hasNews = useChannelNews(channel.id)
  const empty = !hasChannelMenu(context) && !hasNews
  useEffect(() => {
    if (empty) close()
  }, [empty, close])
  if (empty) return null
  const items = channelMenuItems(context)
  const draw = (shown: ChannelMenuItem[]) => shown.map((item) => <MenuItem key={item} {...LOOK[item]} tone={item === 'delete' ? 'danger' : undefined} onPress={actions[item]} />)
  return (
    <ModalSheet title={channelTitle(channel)} onClose={close}>
      <MenuList>
        <MarkChannelReadItem channelId={channel.id} serverId={serverId} onDone={close} />
        {draw(items.filter((item) => BEFORE_MOVES.includes(item)))}
        {context.canManageChannels ? <ChannelMoveItems serverId={serverId} channelId={channel.id} /> : null}
        {context.canManageChannels ? <OrganizeItem serverId={serverId} /> : null}
        {draw(items.filter((item) => !BEFORE_MOVES.includes(item)))}
      </MenuList>
      {context.canManageChannels ? <SyncItem serverId={serverId} channel={channel} canSync={context.canManageRolesHere} /> : null}
      {context.canManageChannels ? <ChannelCategoryField serverId={serverId} channelId={channel.id} /> : null}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ note: { color: colors.textMuted, fontSize: fontSize.sm, paddingHorizontal: spacing.xs } })
