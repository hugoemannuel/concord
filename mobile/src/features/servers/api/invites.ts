import { request } from '../../../shared/api/client'

// Adaptado do desktop (frontend/src/renderer/src/features/servers/api/invites.ts): o app só abre convite logado.

/** Prévia do link de convite (com o token: vem o id do servidor e se já sou membro). */
export interface InvitePreview {
  server_id?: string
  is_member?: boolean
  name: string
  icon_url?: string | null
  member_count: number
  online_count: number
}

export function getInvitePreview(code: string, _signedIn = true): Promise<InvitePreview> {
  return request<InvitePreview>(`/invites/${encodeURIComponent(code)}/preview`)
}
