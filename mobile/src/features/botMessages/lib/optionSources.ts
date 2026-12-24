// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/optionSources.ts): mantenha os dois iguais (aqui a cor do cargo é uma só).
// De onde saem os itens das listas do formulário: as pessoas, os canais e os
// cargos que a tela já tem.
import type { ConversationPerson } from '../../chat/api/conversations'
import type { Channel } from '../../servers/api/channels'
import type { ServerMember } from '../../servers/api/members'
import { roleColorCss, type Role } from '../../servers/lib/permissions'
import type { PickItem } from './commandForm'
import type { OptionChoice } from './types'

export const choiceItems = (choices: OptionChoice[]): PickItem[] =>
  choices.map((c) => ({ value: c.value, label: c.name }))

export const memberItems = (members: ServerMember[]): PickItem[] =>
  members
    .filter((m) => m.username)
    .map((m) => ({
      value: m.user_id,
      label: m.nickname || m.display_name || m.username!,
      detail: m.username,
      avatarUrl: m.avatar_url
    }))

type Person = Pick<ConversationPerson, 'id' | 'username' | 'display_name' | 'avatar_url'>

export const peopleItems = (people: Person[]): PickItem[] =>
  people.map((p) => ({
    value: p.id,
    label: p.display_name || p.username,
    detail: p.username,
    avatarUrl: p.avatar_url
  }))

export const channelItems = (channels: Channel[]): PickItem[] =>
  channels.map((c) => ({ value: c.id, label: c.name }))

export const roleItems = (roles: Role[]): PickItem[] =>
  roles
    .filter((r) => !r.is_default)
    .map((r) => ({ value: r.id, label: r.name ?? '', color: roleColorCss(r.color) }))

/** O item de nome igual ao texto, quando é um só (duas pessoas podem ter o mesmo nome). */
export function exactItem(items: PickItem[], text: string): PickItem | undefined {
  const typed = text.trim().toLowerCase()
  const same = typed ? items.filter((i) => i.label.toLowerCase() === typed) : []
  return same.length === 1 ? same[0] : undefined
}
