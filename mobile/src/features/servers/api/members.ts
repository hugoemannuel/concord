import { request } from '../../../shared/api/client'
import type { CosmeticLook } from '../../../shared/lib/cosmetics'
import { withMemberProfile, type MemberProfile } from '../../memberProfiles/lib/memberProfile'
import type { NameStyle } from '../../profile/lib/nameStyle'
import type { Server } from './servers'

/** Cargo do servidor (backend: internal/role), só os campos que a lista de membros usa. */
export interface Role {
  id: string
  name: string
  /** Cor RGB (0xRRGGBB) ou null. */
  color: number | null
  /** 'solid', 'gradient' ou 'holographic' (ADR 0112); `color` é a primeira cor. */
  color_style?: string
  /** A segunda cor do degradê. */
  color_secondary?: number | null
  /** Ícone ao lado do nome: imagem (/api/role-icons/…) ou emoji, nunca os dois. */
  icon_url?: string | null
  icon_emoji?: string | null
  /** Hierarquia: maior = mais alto. */
  position: number
  /** "Exibir membros separadamente". */
  hoist: boolean
  /** É o @everyone. */
  is_default: boolean
  /** Cargo fixo de sistema (Bots). */
  is_system?: boolean
}

export interface ServerMember extends CosmeticLook {
  user_id: string
  role_ids?: string[]
  username?: string
  display_name?: string
  avatar_url?: string | null
  name_style?: NameStyle
  is_bot?: boolean
  /** Apelido neste servidor (ganha do nome de exibição). */
  nickname?: string | null
  /** O que a pessoa mudou no perfil só neste servidor (ADR 0051). */
  member_profile?: MemberProfile | null
  /** Quando entrou no servidor (o "Membro desde · neste servidor" do cartão). */
  joined_at?: string
}

export interface ServerDetail {
  server: Server
  members: ServerMember[]
  roles?: Role[]
}

/** O servidor com os membros e os cargos (o mesmo GET /servers/:id da web). */
export async function getServerDetail(serverId: string): Promise<ServerDetail> {
  const detail = await request<ServerDetail>(`/servers/${encodeURIComponent(serverId)}`)
  return { ...detail, members: (detail.members ?? []).map(withMemberProfile) }
}
