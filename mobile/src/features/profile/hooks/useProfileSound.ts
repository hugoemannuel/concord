import * as DocumentPicker from 'expo-document-picker'
import { useState } from 'react'
import { commitMe } from '../../auth/store/accountActions'
import type { User } from '../../auth/store/authStore'
import { readSoundDuration } from '../../expressions/lib/soundUpload'
import { deleteProfileSound, uploadProfileSound } from '../api/profileSound'
import { profileSoundDurationError, profileSoundFileError, profileSoundSaveError, type ProfileSoundKind } from '../lib/profileSound'

export interface ProfileSoundEditing {
  busy: 'upload' | 'remove' | null
  error: string | null
  /** Escolhe um áudio no aparelho e já salva. */
  pick: () => Promise<void>
  /** Volta ao som padrão. */
  remove: () => Promise<void>
}

/** Um som do perfil: trocar e tirar salvam na hora, como no desktop. */
export function useProfileSound(kind: ProfileSoundKind): ProfileSoundEditing {
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async (what: 'upload' | 'remove', send: () => Promise<User>): Promise<void> => {
    setBusy(what)
    setError(null)
    try {
      commitMe(await send())
    } catch (err) {
      setError(profileSoundSaveError(kind, err))
    } finally {
      setBusy(null)
    }
  }

  const pick = async (): Promise<void> => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true }).catch(() => null)
    const asset = result?.canceled === false ? result.assets[0] : undefined
    if (!asset) return
    const file = { uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? '' }
    const fileError = profileSoundFileError(kind, { ...file, size: asset.size ?? 0 })
    if (fileError) return setError(fileError)
    const ms = await readSoundDuration(file)
    const durationError = profileSoundDurationError(kind, ms)
    if (durationError || !ms) return setError(durationError)
    await save('upload', () => uploadProfileSound(kind, file, ms))
  }

  return { busy, error, pick, remove: () => save('remove', () => deleteProfileSound(kind)) }
}
