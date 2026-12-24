import { useCallback, useState } from 'react'
import { commitMe } from '../../auth/store/accountActions'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { UploadFile } from '../../../shared/api/upload'
import type { NameplateMode } from '../../../shared/lib/cosmetics'
import { setDecoration, setNameplateMode } from '../../profile/api/cosmetics'
import { deleteProfileImage, uploadProfileImage, type ProfileMediaKind } from '../../profile/api/profileImages'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { ProfileFields } from '../../profile/lib/profileValidation'
import { saveMyProfileFields } from '../../profile/store/myProfileActions'

const FAILED = 'Não foi possível salvar o perfil.'
const messageOf = (err: unknown): string => (err instanceof Error && err.message ? err.message : FAILED)

type Result = Promise<string | null>

/** Editar um perfil: o global ou o de um servidor. Cada ação já salva e devolve o erro (null = salvou). */
export interface ProfileEditing {
  user: User | null
  saving: boolean
  progress: number | null
  apply: (fields: Partial<ProfileFields>) => Result
  /** Escolhe no aparelho, recorta e sobe. */
  pickImage: (kind: ProfileMediaKind) => Result
  removeImage: (kind: ProfileMediaKind) => Result
  setDecoration: (presetId: string | null) => Result
  setNameplate: (mode: NameplateMode) => Result
}

/** O andamento de uma gravação por vez, com o erro já em texto. */
export function useProfileSaving() {
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const run = useCallback(async (job: () => Promise<void>): Result => {
    setSaving(true)
    try {
      await job()
      return null
    } catch (err) {
      return messageOf(err)
    } finally {
      setSaving(false)
      setProgress(null)
    }
  }, [])
  const pickThen = useCallback(
    async (kind: ProfileMediaKind, send: (file: UploadFile, onProgress: (p: number) => void) => Promise<void>): Result => {
      const picked = await pickProfileImage(kind)
      if (!picked) return null
      return 'error' in picked ? picked.error : run(() => send(picked.file, setProgress))
    },
    [run]
  )
  return { saving, progress, run, pickThen }
}

/**
 * Salva o perfil na hora, como o "Aplicar" do desktop: campos (texto, tema, estilo do nome) ou avatar e
 * banner (escolhe, recorta, sobe com progresso e remove). Devolve a mensagem de erro (null = salvou).
 */
export function useProfileApply(): ProfileEditing {
  const user = useAuthStore((s) => s.user)
  const { saving, progress, run, pickThen } = useProfileSaving()
  const commit = (send: () => Promise<User>): Result => run(async () => commitMe(await send()))
  return {
    user,
    saving,
    progress,
    apply: (fields) => run(() => saveMyProfileFields(fields)),
    pickImage: (kind) => pickThen(kind, async (file, onProgress) => commitMe(await uploadProfileImage(kind, file, onProgress))),
    removeImage: (kind) => commit(() => deleteProfileImage(kind)),
    setDecoration: (presetId) => commit(() => setDecoration(presetId)),
    setNameplate: (mode) => commit(() => setNameplateMode(mode))
  }
}
