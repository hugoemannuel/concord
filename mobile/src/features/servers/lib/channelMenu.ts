// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/sidebarMenus.ts): subir, descer e trocar de
// categoria ficam nos itens de mover (components/editor/MoveItems.tsx). Mudou lá, mude aqui.
import type { Channel } from '../api/channels'
import { isDeletableChannel } from './channelDeletion'

export type ChannelMenuItem = 'invite' | 'notifications' | 'make-primary' | 'edit' | 'permissions' | 'delete'

export interface ChannelMenuContext {
  channel: Pick<Channel, 'type' | 'is_system' | 'system_kind' | 'managed'>
  /** Já é o canal principal (onde vão os avisos do servidor). */
  isPrimary: boolean
  canManageChannels: boolean
  canManageServer: boolean
  canManageRolesHere: boolean
  canInvite: boolean
}

/** Canal de sistema (#musica, #avisos) e sala de evento não se editam. */
export const isEditableChannel = (channel: Pick<Channel, 'is_system' | 'managed'>): boolean => !channel.is_system && !channel.managed

const RULES: [ChannelMenuItem, (c: ChannelMenuContext) => boolean][] = [
  ['invite', (c) => c.canInvite],
  ['notifications', (c) => c.channel.type !== 'voice'],
  ['make-primary', (c) => c.canManageServer && c.channel.type === 'text' && !c.isPrimary && !c.channel.managed],
  ['edit', (c) => c.canManageChannels && isEditableChannel(c.channel)],
  ['permissions', (c) => c.canManageRolesHere && isEditableChannel(c.channel)],
  ['delete', (c) => c.canManageChannels && isDeletableChannel(c.channel)]
]

/** Os itens do menu de um canal, na ordem em que aparecem. */
export function channelMenuItems(context: ChannelMenuContext): ChannelMenuItem[] {
  return RULES.filter(([, shown]) => shown(context)).map(([item]) => item)
}

/** Vale abrir o menu? Sem nenhum item (canal de voz de quem só entra e não convida), segurar não faz nada. */
export function hasChannelMenu(context: ChannelMenuContext): boolean {
  return context.canManageChannels || channelMenuItems(context).length > 0
}
