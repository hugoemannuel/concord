// Cópia do desktop (frontend/src/renderer/src/features/plugins/hooks/useAction.ts): mantenha os dois iguais.
import { useState } from 'react'
import { orToast } from '../lib/pluginErrors'

/** Uma ação com botão: `busy` enquanto roda, e o erro vira aviso. */
export function useAction(): { busy: boolean; run: (action: () => Promise<void>) => void } {
  const [busy, setBusy] = useState(false)
  return {
    busy,
    run(action) {
      if (busy) return
      setBusy(true)
      void orToast(action).finally(() => setBusy(false))
    }
  }
}
