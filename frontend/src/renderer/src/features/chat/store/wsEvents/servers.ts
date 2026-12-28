// O servidor e seus membros: edição, exclusão, entrada/saída de membros e as
// mudanças de cargos e permissões (que podem tirar a pessoa do canal aberto).
import type { WsEvent } from '../../../../shared/api/ws'
import type { RoomKey } from '../chatStore'
import type { ChatWsContext, WsHandler } from './context'
import type { Server, ServerMember } from '../../../servers/api/servers'
import { useServerStore } from '../../../servers/store/serverStore'
import { useCallStore } from '../../../call/store/callStore'
import { handleServerRoleEvent, removedMessage } from '../../../servers/store/serverEvents'
import { showToast } from '../../../../shared/store/toastStore'
import { router } from '../../../../app/router'
import { createSpreadRefresh } from '../../../servers/lib/spreadRefresh'
import { useAuthStore } from '../../../auth/store/authStore'
import { usePendingCountsStore } from '../../../joinrequests/store/pendingCountsStore'
import { serverViewCache } from '../../../servers/lib/serverViewCache'
import { channelOnScreen } from '../../../servers/lib/serverOnScreen'
import { channelOfRoom } from '../../../topics/store/topicStore'

/** O canal aberto que sumiu da lista do servidor (a pessoa perdeu o acesso), ou null. */
export function lostChannelRoom(
  room: RoomKey | null,
  before: string[],
  after: string[]
): RoomKey | null {
  if (!room?.startsWith('channel:')) return null
  const open = room.slice('channel:'.length)
  return before.includes(open) && !after.includes(open) ? room : null
}

const channelsOf = (ctx: ChatWsContext, serverId: string): string[] =>
  ctx.get().channelsByServer[serverId] ?? []

async function refreshIfCurrent(serverId: string): Promise<void> {
  const servers = useServerStore.getState()
  if (servers.currentServer?.id === serverId) await servers.refreshServer(serverId)
}

/** O canal na tela: o da rota (fórum e tópico em tela cheia não têm a sala dele aberta) ou o da sala ativa. */
function roomOnScreen(ctx: ChatWsContext): RoomKey | null {
  const channelId = channelOnScreen(router.state?.location?.pathname)
  return channelId ? `channel:${channelId}` : channelOfRoom(ctx.get().activeRoom)
}

/**
 * Relê o que a pessoa vê do servidor (cargos/canais mudaram) e, se o canal
 * aberto sumiu para ela, sai dele.
 */
export async function reconcileAfterPermissionChange(
  serverId: string,
  ctx: ChatWsContext
): Promise<void> {
  const before = channelsOf(ctx, serverId)
  await refreshIfCurrent(serverId)
  await ctx.get().fetchChannelsForServers([serverId])
  const lost = lostChannelRoom(roomOnScreen(ctx), before, channelsOf(ctx, serverId))
  if (!lost) return
  ctx.get().closeRoom(lost)
  void router.navigate(`/servers/${serverId}`)
}

/** Saiu, foi expulso ou banido: o servidor some e, se não foi por vontade própria, avisa. */
export function removeServer(serverId: string, reason: string, ctx: ChatWsContext): void {
  const name = useServerStore.getState().servers.find((s) => s.id === serverId)?.name
  ctx.get().handleServerDeleted(serverId)
  useServerStore.getState().removeLocalServer(serverId)
  const message = removedMessage(reason, name)
  if (message) showToast.error(message)
}

/**
 * Releitura depois de server:permissions:invalidate, espalhada em até 1,5 s
 * entre os clientes (quem perdeu acesso já saiu das salas no servidor).
 */
const spreadPermissionRefresh = createSpreadRefresh({ maxDelayMs: 1500 })

const currentUserId = (): string | undefined => useAuthStore.getState().user?.id

/** Cargos, permissões e saída do servidor (sair, expulsão, banimento). true = tratado. */
export const handleRoleEvent = (event: WsEvent, ctx: ChatWsContext): boolean =>
  handleServerRoleEvent(event, {
    onServerRemoved: (serverId, reason) => removeServer(serverId, reason, ctx),
    onPermissionsChanged: (serverId) => {
      // A tela guardada pode mostrar um canal que a pessoa deixou de ver.
      serverViewCache.invalidate(serverId)
      // Saiu da conta (ou entrou outra) antes da releitura: ela não sai.
      const userId = currentUserId()
      spreadPermissionRefresh(serverId, () => {
        if (currentUserId() !== userId) return
        void reconcileAfterPermissionChange(serverId, ctx)
        // Virei (ou deixei de ser) quem administra o servidor: o selo de pedidos muda.
        void usePendingCountsStore.getState().load()
      })
    }
  })

function clearSuspendedChannels(serverId: string, channelIds: string[], ctx: ChatWsContext): void {
  const rooms = channelIds.map((cid): RoomKey => `channel:${cid}`)
  const roomSet = new Set<RoomKey>(rooms)
  ctx.set((state) => {
    const messagesByRoom = { ...state.messagesByRoom }
    const unreadByRoom = { ...state.unreadByRoom }
    for (const room of rooms) {
      delete messagesByRoom[room]
      delete unreadByRoom[room]
    }
    const unreadByServer = { ...state.unreadByServer }
    delete unreadByServer[serverId]
    const channelsByServer = { ...state.channelsByServer }
    delete channelsByServer[serverId]
    return {
      messagesByRoom,
      unreadByRoom,
      unreadByServer,
      channelsByServer,
      activeRoom: state.activeRoom && roomSet.has(state.activeRoom) ? null : state.activeRoom
    }
  })
  for (const room of rooms) ctx.dropRoom(room)
}

function leaveCallInServer(serverId: string, channelIds: string[]): void {
  const call = useCallStore.getState()
  if (call.status === 'idle' || call.type !== 'channel') return
  const sameServer =
    call.serverId === serverId || (call.channelId !== null && channelIds.includes(call.channelId))
  if (sameServer && typeof call.endCall === 'function') call.endCall()
}

function handleServerSuspended(serverId: string, ctx: ChatWsContext): void {
  serverViewCache.invalidate(serverId)
  const channelIds = ctx.get().channelsByServer[serverId] ?? []
  clearSuspendedChannels(serverId, channelIds, ctx)
  leaveCallInServer(serverId, channelIds)
}

function handleServerReactivated(serverId: string, ctx: ChatWsContext): void {
  serverViewCache.invalidate(serverId)
  const servers = useServerStore.getState()
  if (servers.currentServer?.id === serverId) void servers.refreshServer(serverId)
  void ctx.get().fetchChannelsForServers([serverId])
}

const handleUpdate: WsHandler = (payload, ctx) => {
  const serverId = payload.server_id as string
  const srv = payload.server as Server | undefined
  const servers = useServerStore.getState()
  // O evento já traz o servidor inteiro: aplica por cima, sem recarregar.
  if (!srv) {
    if (serverId && servers.currentServer?.id === serverId) {
      servers.selectServer(serverId).catch(() => {})
    }
    return
  }
  const prev =
    servers.currentServer?.id === srv.id
      ? servers.currentServer
      : servers.servers?.find((s) => s.id === srv.id)
  const wasSuspended = Boolean(prev?.suspended_at)
  const isSuspended = Boolean(srv.suspended_at)
  servers.updateLocalServer(srv)
  if (!wasSuspended && isSuspended) handleServerSuspended(srv.id, ctx)
  else if (wasSuspended && !isSuspended) handleServerReactivated(srv.id, ctx)
}

const handleDelete: WsHandler = (payload, ctx) => {
  const serverId = payload.server_id as string
  if (!serverId) return
  ctx.get().handleServerDeleted(serverId)
  useServerStore.getState().removeLocalServer(serverId)
}

/** Entrei num servidor (ou criei um), talvez em outro aparelho meu. */
const handleJoined: WsHandler = (payload) => {
  const serverId = payload.server_id as string
  const servers = useServerStore.getState()
  if (serverId && !servers.servers.some((s) => s.id === serverId)) void servers.fetchServers()
}

const handleMemberUpdate: WsHandler = (payload) => {
  const serverId = payload.server_id as string
  const member = payload.member as ServerMember
  if (serverId && member) useServerStore.getState().updateMember(serverId, member)
}

const handleMemberJoin: WsHandler = (payload) => {
  const serverId = payload.server_id as string
  const member = payload.member as Parameters<
    ReturnType<typeof useServerStore.getState>['addMember']
  >[1]
  if (serverId && member) useServerStore.getState().addMember(serverId, member)
}

const handleMemberLeave: WsHandler = (payload) => {
  const serverId = payload.server_id as string
  const userId = payload.user_id as string
  if (serverId && userId) useServerStore.getState().removeMember(serverId, userId)
}

export const SERVER_HANDLERS: Record<string, WsHandler> = {
  'server:update': handleUpdate,
  'server:delete': handleDelete,
  'server:joined': handleJoined,
  'server:member:update': handleMemberUpdate,
  'server:member:join': handleMemberJoin,
  'server:member:leave': handleMemberLeave
}
