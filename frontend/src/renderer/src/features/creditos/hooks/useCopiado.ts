import { useEffect, useState } from 'react'
import { copyText } from '../../../shared/lib/clipboard'
import { copiedFlash, type CopiedFlash } from '../lib/copiado'

/** Qual botão de copiar está mostrando "Copiado" (null = nenhum) e o copiar. */
export function useCopiado(): { copied: string | null; copy: CopiedFlash['copy'] } {
  const [copied, setCopied] = useState<string | null>(null)
  const [flash] = useState(() => copiedFlash(setCopied, copyText))
  useEffect(() => flash.dispose, [flash])
  return { copied, copy: flash.copy }
}
