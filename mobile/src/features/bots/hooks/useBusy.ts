import { useState } from 'react'
import { orToast } from '../lib/botErrors'

export type Run = (action: () => Promise<unknown>) => Promise<boolean>

/** Uma ação com botão: `busy` enquanto roda, sem repetir o toque; o erro vira aviso (`warn`, o de cada área). */
export function useBusy(warn: Run = orToast): { busy: boolean; run: Run } {
  const [busy, setBusy] = useState(false)
  return {
    busy,
    run: async (action) => {
      if (busy) return false
      setBusy(true)
      const ok = await warn(action)
      setBusy(false)
      return ok
    }
  }
}
