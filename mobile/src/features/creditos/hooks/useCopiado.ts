import * as Clipboard from 'expo-clipboard'
import { useEffect, useMemo, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { copiedFlash } from '../lib/copiado'

async function toClipboard(text: string): Promise<boolean> {
  try {
    await Clipboard.setStringAsync(text)
    return true
  } catch {
    showToast('Não foi possível copiar.', 'error')
    return false
  }
}

/** Copiar com o "Copiado" no próprio botão por 2 s. */
export function useCopiado(): { copied: string | null; copy: (key: string, text: string) => void } {
  const [copied, setCopied] = useState<string | null>(null)
  const flash = useMemo(() => copiedFlash(setCopied, toClipboard), [])
  useEffect(() => () => flash.dispose(), [flash])
  return { copied, copy: (key, text) => void flash.copy(key, text) }
}
