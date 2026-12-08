import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { ProfileSoundKind } from '../../call/lib/profileSound'
import { readMediaMeta } from '../../chat/lib/readMediaMeta'
import { deleteProfileSound, uploadProfileSound } from '../api/profileSound'
import {
  profileSoundDurationError,
  profileSoundFileError,
  profileSoundSaveError
} from '../lib/profileSoundFile'

/**
 * Um som do perfil (Configurações → Perfis): troca e remoção salvam na hora,
 * como o aniversário. O som salvo fica no usuário (authStore).
 */
export interface ProfileSoundState {
  busy: 'upload' | 'remove' | null
  error: string | null
  pick: (file: File) => Promise<void>
  remove: () => Promise<void>
}

/** O status da sessão é o escolhido; a resposta também traz, mas o local manda. */
function commitUser(latest: User): void {
  const current = useAuthStore.getState().user
  useAuthStore.getState().setUser({ ...latest, status: current?.status ?? latest.status })
}

type ProfileSoundStore = UseBoundStore<StoreApi<ProfileSoundState>>

function createProfileSoundStore(kind: ProfileSoundKind): ProfileSoundStore {
  return create<ProfileSoundState>()((set, get) => {
    const save = async (busy: 'upload' | 'remove', call: () => Promise<User>): Promise<void> => {
      set({ busy, error: null })
      try {
        commitUser(await call())
      } catch (err) {
        set({
          error: profileSoundSaveError(kind, err, err instanceof ApiError ? err.status : undefined)
        })
      } finally {
        set({ busy: null })
      }
    }

    return {
      busy: null,
      error: null,

      pick: async (file) => {
        if (get().busy) return
        const fileError = profileSoundFileError(kind, file)
        if (fileError) return set({ error: fileError })
        const { duration_ms: durationMs } = await readMediaMeta(file, 'audio')
        const durationError = profileSoundDurationError(kind, durationMs)
        if (durationError || !durationMs) return set({ error: durationError })
        await save('upload', () => uploadProfileSound(kind, file, durationMs))
      },

      remove: () => save('remove', () => deleteProfileSound(kind))
    }
  })
}

/** Um store por som (o envio de um não trava o outro). */
export const profileSoundStores: Record<ProfileSoundKind, ProfileSoundStore> = {
  entrance: createProfileSoundStore('entrance'),
  exit: createProfileSoundStore('exit'),
  live: createProfileSoundStore('live')
}
