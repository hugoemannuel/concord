import { useRouter } from 'expo-router'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { usePublishMatchStore } from '../../salinhasEmJogo/store/publishMatchStore'
import { useServerCardStore } from '../../serverprofile/store/serverCardStore'
import type { Server } from '../api/servers'
import { markServerRead } from '../lib/markServerRead'
import type { SERVER_MENU_LOOK } from '../lib/serverMenuLook'
import { useChannelEditorStore } from '../store/channelEditorStore'
import { useSelectedServerStore } from '../store/selectedServerStore'

/** O que se abre por cima do menu do servidor. */
export type ServerMenuPanel = 'menu' | 'mute' | 'level' | 'invite' | 'events' | 'nickname' | 'report' | 'leave' | 'delete'

/** As ações dos dois menus do servidor, sobre o servidor do menu (aberto ou não). */
export function useServerMenuActions(server: Server, onPanel: (panel: ServerMenuPanel) => void, onClose: () => void): Record<keyof typeof SERVER_MENU_LOOK, () => void> {
  const router = useRouter()
  const { id, name } = server
  const and = (action: () => void) => () => {
    onClose()
    action()
  }
  // O que se cria aparece na lista do servidor: abre ele antes.
  const onServer = (action: () => void) =>
    and(() => {
      useSelectedServerStore.getState().select(id)
      action()
    })
  const panel = (next: ServerMenuPanel) => () => onPanel(next)
  return {
    markRead: and(() => markServerRead(id)),
    invite: panel('invite'),
    publishMatch: and(() => usePublishMatchStore.getState().open(id)),
    notifications: and(() => useNotifySettingsStore.getState().openModal({ serverId: id, name })),
    settings: and(() => router.push(`/servidor/${id}/configuracoes`)),
    level: panel('level'),
    profile: and(() => useServerCardStore.getState().open(id)),
    nickname: panel('nickname'),
    memberProfile: and(() => router.push(`/configuracoes/profiles?servidor=${id}`)),
    createChannel: onServer(() => useChannelEditorStore.getState().open({ kind: 'create-channel', serverId: id })),
    createCategory: onServer(() => useChannelEditorStore.getState().open({ kind: 'create-category', serverId: id })),
    events: panel('events'),
    boasVindas: onServer(() => useBoasVindasStore.getState().openReview(id)),
    report: panel('report'),
    leave: panel('leave'),
    delete: panel('delete')
  }
}
