// De quem é o "@nick" tocado (o findMentionUserSync do desktop): primeiro o que o app já tem na memória.

interface Person {
  id: string
  username?: string | null
}

export interface MentionSources {
  members?: { user_id: string; username?: string | null }[]
  me?: Person | null
  /** Quem está nas minhas conversas e os amigos. */
  people?: Person[]
}

const RESERVED = new Set(['all', 'here', 'everyone'])

/** @all, @here e @everyone não são pessoas: o chip não abre nada. */
export const isEveryoneMention = (nick: string): boolean => RESERVED.has(nick.toLowerCase())

export function mentionedUserId(username: string, { members = [], me, people = [] }: MentionSources): string | null {
  const nick = username.toLowerCase()
  const same = (p: { username?: string | null }): boolean => p.username?.toLowerCase() === nick
  const member = members.find(same)
  if (member) return member.user_id
  if (me && same(me)) return me.id
  return people.find(same)?.id ?? null
}
