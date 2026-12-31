import { File, Paths } from 'expo-file-system'
import { request } from '../../../shared/api/client'
import type { User } from '../../auth/store/authStore'
import type { MemberProfileView } from '../../memberProfiles/lib/memberProfile'
import type { CutClip } from '../lib/clipBridge'

/** Até 1 MB: numa conexão lenta passa do limite de um pedido comum. */
const UPLOAD_TIMEOUT_MS = 90_000

const GLOBAL = '/users/me/note-music'
const inServer = (serverId: string): string => `/servers/${encodeURIComponent(serverId)}/my-profile/note-music`

/** O corpo é o próprio trecho (o React Native lê do disco); o nome e a duração vão na URL. */
async function upload<T>(path: string, clip: CutClip, title: string): Promise<T> {
  const file = new File(Paths.cache, `trecho-${Date.now()}`)
  try {
    file.create({ overwrite: true })
    await file.write(clip.base64, { encoding: 'base64' })
    const body = await (await fetch(file.uri)).blob()
    return await request<T>(`${path}?duration_ms=${clip.durationMs}&title=${encodeURIComponent(title)}`, {
      method: 'POST',
      timeoutMs: UPLOAD_TIMEOUT_MS,
      headers: { 'Content-Type': clip.mimeType },
      body
    })
  } finally {
    if (file.exists) file.delete()
  }
}

export const uploadNoteMusic = (clip: CutClip, title: string): Promise<User> => upload<User>(GLOBAL, clip, title)
export const deleteNoteMusic = (): Promise<User> => request<User>(GLOBAL, { method: 'DELETE' })
export const uploadServerNoteMusic = (serverId: string, clip: CutClip, title: string): Promise<MemberProfileView> => upload<MemberProfileView>(inServer(serverId), clip, title)
export const deleteServerNoteMusic = (serverId: string): Promise<MemberProfileView> => request<MemberProfileView>(inServer(serverId), { method: 'DELETE' })
