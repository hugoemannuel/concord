import { useEffect } from 'react'
import { startSalinhasEvents } from '../lib/salinhasEvents'

/** Enquanto a tela está aberta, salinhas:changed atualiza o que ela mostra. */
export function useSalinhasEvents(): void {
  useEffect(() => startSalinhasEvents(), [])
}
