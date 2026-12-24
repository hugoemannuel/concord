import type { Channel } from '../../servers/api/channels'
import { rolePaint } from '../../servers/lib/rolePaint'
import type { Role } from '../../servers/lib/permissions'

// Os canais e cargos que uma regra pode usar, e os nomes deles nas frases.

export interface PlaceRole {
  id: string
  name: string
  color?: string
}

export interface Places {
  serverId: string
  serverName: string
  channels: { id: string; name: string }[]
  roles: PlaceRole[]
}

/** O bot escreve em canal de texto; canal de sistema e 18+ não aceitam bot. */
export function placesOf(server: { id: string; name: string }, channels: Channel[], roles: Role[]): Places {
  return {
    serverId: server.id,
    serverName: server.name,
    channels: channels
      .filter((c) => c.type === 'text' && !c.is_system && !c.age_restricted)
      .map(({ id, name }) => ({ id, name })),
    roles: roles
      .filter((r) => !r.is_default && !r.is_system && !r.bot_id)
      .sort((a, b) => b.position - a.position)
      .map((r) => ({ id: r.id, name: r.name, color: rolePaint(r)?.swatch }))
  }
}

export const LOST_CHANNEL = 'um canal que não está neste servidor'
export const LOST_ROLE = 'que não está neste servidor'

export function channelLabel(places: Places | null, id: string | undefined): string {
  if (!id) return 'um canal'
  const found = places?.channels.find((c) => c.id === id)
  return found ? `#${found.name}` : LOST_CHANNEL
}

export function roleLabel(places: Places | null, id: string | undefined): string {
  if (!id) return 'um cargo'
  const found = places?.roles.find((r) => r.id === id)
  return `o cargo ${found ? found.name : LOST_ROLE}`
}
