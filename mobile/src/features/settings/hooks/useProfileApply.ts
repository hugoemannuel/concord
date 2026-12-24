import { useCallback, useState } from 'react'
import { commitMe } from '../../auth/store/accountActions'
import { useAuthStore } from '../../auth/store/authStore'
import { deleteProfileImage, uploadProfileImage, type ProfileImageKind } from '../../profile/api/profileImages'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import type { ProfileFields } from '../../profile/lib/profileValidation'
import { saveMyProfileFields } from '../../profile/store/myProfileActions'

const FAILED = 'Não foi possível salvar o perfil.'
const messageOf = (err: unknown): string => (err instanceof Error && err.message ? err.message : FAILED)

/**
 * Salva o perfil na hora, como o "Aplicar" do desktop: campos (texto, tema, estilo do nome) ou avatar e
 * banner (escolhe, recorta, sobe com progresso e remove). Devolve a mensagem de erro (null = salvou).
 */
export function useProfileApply() {
  const user = useAuthStore((s) => s.user)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)

  const run = useCallback(async (job: () => Promise<void>): Promise<string | null> => {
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

  const apply = useCallback((fields: Partial<ProfileFields>) => run(() => saveMyProfileFields(fields)), [run])

  const pickImage = useCallback(
    async (kind: ProfileImageKind): Promise<string | null> => {
      const picked = await pickProfileImage(kind)
      if (!picked) return null
      if ('error' in picked) return picked.error
      return run(async () => commitMe(await uploadProfileImage(kind, picked.file, setProgress)))
    },
    [run]
  )

  const removeImage = useCallback((kind: ProfileImageKind) => run(async () => commitMe(await deleteProfileImage(kind))), [run])

  return { user, saving, progress, apply, pickImage, removeImage }
}
