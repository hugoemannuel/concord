import { useState } from 'react'
import { saveBlob } from '../../chat/lib/downloadFile'
import { isUntouched, type EditState } from '../lib/editState'
import { exportPhoto, FAILED, type Photo } from '../lib/photo'
import type { EditResult } from '../store/imageEditorStore'

/** O que sai do editor: sem nada mudado, o próprio original (sem regravar). */
export async function resultOf(
  photo: Photo,
  state: EditState,
  render: typeof exportPhoto = exportPhoto
): Promise<EditResult> {
  if (isUntouched(state)) return { file: photo.file }
  return { file: await render(photo, state), edit: { original: photo.file, state } }
}

/** Concluir e baixar: monta o arquivo e avisa se não deu. */
export function useEditOutput(
  photo: Photo | null,
  state: EditState,
  onDone: (result: EditResult) => void
): { busy: boolean; error: string | null; finish: () => void; download: () => void } {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = (use: (result: EditResult) => void) => (): void => {
    if (!photo || busy) return
    setBusy(true)
    setError(null)
    resultOf(photo, state)
      .then(use)
      .catch(() => setError(FAILED))
      .finally(() => setBusy(false))
  }
  return { busy, error, finish: run(onDone), download: run(({ file }) => saveBlob(file, file.name)) }
}
