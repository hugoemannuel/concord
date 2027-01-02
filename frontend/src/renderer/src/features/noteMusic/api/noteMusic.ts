import { request } from '../../../shared/api/client'
import type { User } from '../../auth/store/authStore'
import type { MemberProfileView } from '../../memberProfiles/lib/memberProfile'
import type { SongClip } from '../lib/clip/cutSong'

/** Até 1 MB: numa conexão lenta passa dos 15 s de um pedido comum. */
const UPLOAD_TIMEOUT_MS = 90_000

const GLOBAL = '/users/me/note-music'
const inServer = (serverId: string): string =>
  `/servers/${encodeURIComponent(serverId)}/my-profile/note-music`

/** O corpo é o próprio trecho; o nome e a duração vão na URL. */
function upload<T>(path: string, clip: SongClip, title: string): Promise<T> {
  const query = new URLSearchParams({ duration_ms: String(clip.durationMs), title })
  return request<T>(`${path}?${query}`, {
    method: 'POST',
    timeoutMs: UPLOAD_TIMEOUT_MS,
    headers: { 'Content-Type': clip.type },
    body: new Blob([clip.data as BlobPart], { type: clip.type })
  })
}

export const uploadNoteMusic = (clip: SongClip, title: string): Promise<User> =>
  upload<User>(GLOBAL, clip, title)

export const deleteNoteMusic = (): Promise<User> => request<User>(GLOBAL, { method: 'DELETE' })

export const uploadServerNoteMusic = (
  serverId: string,
  clip: SongClip,
  title: string
): Promise<MemberProfileView> => upload<MemberProfileView>(inServer(serverId), clip, title)

export const deleteServerNoteMusic = (serverId: string): Promise<MemberProfileView> =>
  request<MemberProfileView>(inServer(serverId), { method: 'DELETE' })
