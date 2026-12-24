import { useState } from 'react'
import { orToast } from '../lib/botErrors'

/** Uma ação com botão: `busy` enquanto roda, sem repetir o clique; o erro vira aviso. */
export function useBusy(): { busy: boolean; run: (action: () => Promise<unknown>) => Promise<boolean> } {
  const [busy, setBusy] = useState(false)
  return {
    busy,
    run: async (action) => {
      if (busy) return false
      setBusy(true)
      const ok = await orToast(action)
      setBusy(false)
      return ok
    }
  }
}
