import { request } from '../../../shared/api/client'

export interface FoundUser {
  id: string
  username: string
  display_name: string
}

export function searchUsers(username: string): Promise<FoundUser[]> {
  return request<FoundUser[]>(`/users/search?username=${encodeURIComponent(username)}`)
}
