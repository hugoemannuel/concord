import { useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { EditOutcome, EditToast } from '../lib/userModeration'

const SKIPPED: EditOutcome = { ok: false, changed: false, error: null }

/** Deu certo: aviso no rodapé. O erro fica escrito na folha, que continua aberta. */
export const EDIT_TOAST: EditToast = { success: (msg) => showToast(msg), info: (msg) => showToast(msg), error: () => undefined }

interface EditRun<K> {
  pending: K | null
  run: (kind: K, perform: () => Promise<EditOutcome>) => Promise<EditOutcome>
}

/** Uma edição por vez: o segundo toque, antes de o botão travar, não manda de novo. */
export function useEditRun<K extends string>(): EditRun<K> {
  const [pending, setPending] = useState<K | null>(null)
  const running = useRef(false)

  const run = async (kind: K, perform: () => Promise<EditOutcome>): Promise<EditOutcome> => {
    if (running.current) return SKIPPED
    running.current = true
    setPending(kind)
    const outcome = await perform()
    running.current = false
    setPending(null)
    return outcome
  }

  return { pending, run }
}
