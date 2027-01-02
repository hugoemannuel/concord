import { useState } from 'react'
import { saveLocalFile } from '../../chat/lib/chatFiles'
import { isUntouched, type EditState } from '../lib/editState'
import { exportPhoto, FAILED, type Photo } from '../lib/photo'
import type { EditResult } from '../store/imageEditorStore'

/** O que sai do editor: sem nada mudado, o próprio original (sem regravar). */
async function resultOf(photo: Photo, state: EditState): Promise<EditResult> {
  if (isUntouched(state)) return { file: photo.file }
  return { file: await exportPhoto(photo, state), edit: { original: photo.file, state } }
}

const toDevice = async ({ file }: EditResult): Promise<void> => {
  await saveLocalFile(file.uri, file.name, file.mimeType)
}

/** Concluir e baixar: monta o arquivo e avisa se não deu. */
export function useEditOutput(photo: Photo | null, state: EditState, onDone: (result: EditResult) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (use: (result: EditResult) => void | Promise<void>) => (): void => {
    if (!photo || busy) return
    setBusy(true)
    setError(null)
    resultOf(photo, state)
      .then(use)
      .catch(() => setError(FAILED))
      .finally(() => setBusy(false))
  }
  return { busy, error, finish: run(onDone), download: run(toDevice) }
}
