import { request } from '../../../shared/api/client'

/** Uma pessoa achada pelo @ (sem e-mail). */
export interface FoundUser {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
}

/** Pessoas de toda a Salinha pelo começo do @ (a mesma busca do desktop). */
export async function searchUsers(username: string): Promise<FoundUser[]> {
  const found = await request<FoundUser[] | null>(`/users/search?username=${encodeURIComponent(username)}`)
  return Array.isArray(found) ? found : []
}
