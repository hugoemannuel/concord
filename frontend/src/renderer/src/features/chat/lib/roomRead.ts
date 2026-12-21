/** O pedaço do chatStore que ler uma sala troca. */
export interface RoomReadState {
  channelsByServer: Record<string, string[]>
  unreadByRoom: Record<string, number>
  mentionsByRoom: Record<string, number>
  unreadByServer: Record<string, number>
  mentionsByServer: Record<string, number>
}

/** Abriu a sala: zera as não lidas e as menções dela e do servidor do canal. */
export function withRoomRead(
  state: RoomReadState,
  room: string
): Omit<RoomReadState, 'channelsByServer'> {
  const channelId = room.startsWith('channel:') ? room.slice('channel:'.length) : null
  const serverId = Object.keys(state.channelsByServer).find(
    (id) => channelId !== null && state.channelsByServer[id].includes(channelId)
  )
  const read = (map: Record<string, number>): Record<string, number> =>
    serverId ? { ...map, [serverId]: 0 } : map
  return {
    unreadByRoom: { ...state.unreadByRoom, [room]: 0 },
    mentionsByRoom: { ...state.mentionsByRoom, [room]: 0 },
    unreadByServer: read(state.unreadByServer),
    mentionsByServer: read(state.mentionsByServer)
  }
}
