// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/places.ts): mantenha os dois iguais
// (aqui a bolinha do cargo usa a primeira cor dele).
import type { Channel } from '../../servers/api/channels'
import { roleColors } from '../../servers/lib/roleLook'
import type { Role } from '../../servers/lib/permissions'

// Os canais e cargos que uma regra pode usar, e os nomes deles nas frases.

export interface PlaceRole {
  id: string
  name: string
  position: number
  color?: string
}

export interface Places {
  serverId: string
  serverName: string
  channels: { id: string; name: string }[]
  roles: PlaceRole[]
  /** O cargo do próprio bot; null se ele ainda não está no servidor. */
  botRole: { id: string; position: number } | null
  /** Todos os cargos que mudam de lugar, do mais alto para o mais baixo. */
  roleOrder: string[]
}

/** O bot escreve em canal de texto; canal de sistema e 18+ não aceitam bot. */
export function placesOf(
  server: { id: string; name: string },
  channels: Channel[],
  roles: Role[],
  botId: string
): Places {
  const ordered = roles.filter((r) => !r.is_default && !r.is_system).sort((a, b) => b.position - a.position)
  const own = ordered.find((r) => r.bot_id === botId)
  return {
    serverId: server.id,
    serverName: server.name,
    channels: channels
      .filter((c) => c.type === 'text' && !c.is_system && !c.age_restricted)
      .map(({ id, name }) => ({ id, name })),
    roles: ordered
      .filter((r) => !r.bot_id)
      .map((r) => ({ id: r.id, name: r.name ?? '', position: r.position, color: roleColors(r)[0] })),
    botRole: own ? { id: own.id, position: own.position } : null,
    roleOrder: ordered.map((r) => r.id)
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
