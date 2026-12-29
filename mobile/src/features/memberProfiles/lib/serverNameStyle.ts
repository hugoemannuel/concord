import type { NameStyle } from '../../profile/lib/nameStyle'
import type { MemberProfile } from './memberProfile'

interface NamedMember {
  user_id: string
  nickname?: string | null
  name_style?: Partial<NameStyle> | null
  member_profile?: MemberProfile | null
}

/** O que o StyledName precisa saber: o estilo e, quando vale o do perfil comum, de quem é (para pegar o mais novo). */
export interface NameStyleSource {
  userId?: string
  nameStyle?: Partial<NameStyle> | null
}

/** O estilo do nome num servidor: o escolhido para lá ganha de tudo; apelido não leva estilo; senão, o da pessoa. */
export function serverNameStyle(member: NamedMember): NameStyleSource {
  const own = member.member_profile?.name_style
  if (own) return { nameStyle: own }
  return member.nickname?.trim() ? { nameStyle: null } : { userId: member.user_id, nameStyle: member.name_style }
}

interface Author {
  id: string
  display_name?: string
  name_style?: Partial<NameStyle> | null
}

/** O mesmo para quem escreveu a mensagem: `shown` é o nome que aparece (diferente do de exibição = apelido). */
export function authorNameStyle(author: Author | undefined, shown: string, own: MemberProfile | undefined): NameStyleSource {
  if (!author) return {}
  return serverNameStyle({ user_id: author.id, name_style: author.name_style, member_profile: own, nickname: shown === author.display_name ? null : shown })
}
