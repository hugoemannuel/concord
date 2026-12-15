import { useState } from 'react'
import type { ComunicadoAccount } from '../../api/envios/comunicados'
import type { ComunicadoAudience, ComunicadoDraft } from '../../lib/envios/comunicado'

const EMPTY: ComunicadoDraft = { text: '', testedText: null, audience: 'all', picked: [] }

export interface ComunicadoDraftState {
  draft: ComunicadoDraft
  setText(text: string): void
  setAudience(audience: ComunicadoAudience): void
  pick(account: ComunicadoAccount): void
  unpick(id: string): void
  /** O texto (aparado) que acabou de chegar na própria DM. */
  markTested(text: string): void
}

/** O texto, para quem vai e o que já foi testado. */
export function useComunicadoDraft(): ComunicadoDraftState {
  const [draft, setDraft] = useState<ComunicadoDraft>(EMPTY)
  const patch = (p: Partial<ComunicadoDraft>): void => setDraft((d) => ({ ...d, ...p }))
  return {
    draft,
    setText: (text) => patch({ text }),
    setAudience: (audience) => patch({ audience }),
    pick: (account) =>
      setDraft((d) => (d.picked.some((a) => a.id === account.id) ? d : { ...d, picked: [...d.picked, account] })),
    unpick: (id) => setDraft((d) => ({ ...d, picked: d.picked.filter((a) => a.id !== id) })),
    markTested: (testedText) => patch({ testedText })
  }
}
