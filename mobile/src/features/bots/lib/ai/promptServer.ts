// Cópia do desktop (frontend/src/renderer/src/features/bots/lib/ai/promptServer.ts): mantenha os dois iguais.
import type { Channel } from '../../../servers/api/channels'
import type { Server } from '../../../servers/api/servers'
import { Perm, has, type Role } from '../../../servers/lib/permissions'
import type { PromptServer } from './botPrompt'

const isPrivate = (channel: Channel, everyoneId: string | undefined): boolean =>
  (channel.overwrites ?? []).some((o) => o.target_id === everyoneId && has(o.deny, Perm.VIEW_CHANNEL))

/** Só o que ajuda a IA: canais de texto abertos e cargos que dá para dar. */
export function promptServer(server: Pick<Server, 'id' | 'name'>, channels: Channel[], roles: Role[]): PromptServer {
  const everyone = roles.find((r) => r.is_default)?.id
  const named = ({ id, name }: { id: string; name?: string }): { id: string; name: string } => ({ id, name: name ?? '' })
  return {
    ...named(server),
    channels: channels.filter((c) => c.type === 'text' && !isPrivate(c, everyone)).map(named),
    roles: roles.filter((r) => !r.is_default && !r.is_system && !r.bot_id).map(named)
  }
}
