import { useEffect, useState } from 'react'
import { fetchTextHead } from '../lib/textFile'

interface TextFileState {
  /** Texto já baixado (null enquanto carrega ou se falhou). */
  text: string | null
  failed: boolean
}

const LOADING: TextFileState = { text: null, failed: false }

/** Começo (maxBytes) de um anexo de texto. */
export function useTextFile(attachmentId: string, maxBytes: number): TextFileState {
  const [state, setState] = useState<TextFileState>(LOADING)
  useEffect(() => {
    let cancelled = false
    fetchTextHead(attachmentId, maxBytes).then(
      (text) => !cancelled && setState({ text, failed: false }),
      () => !cancelled && setState({ text: null, failed: true })
    )
    return () => {
      cancelled = true
    }
  }, [attachmentId, maxBytes])
  return state
}
