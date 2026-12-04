import { create } from 'zustand'
import { getLinkPreview, type LinkPreview } from '../api/linkPreviews'

export type LinkPreviewEntry =
  | { status: 'loading' }
  | { status: 'ready'; preview: LinkPreview }
  /** A página não tem cartão (o servidor guarda a falha por 24 h). */
  | { status: 'none' }
  /** Falha passageira (limite, rede): tenta de novo quando o cartão aparecer outra vez. */
  | { status: 'error' }

interface LinkPreviewState {
  entries: Record<string, LinkPreviewEntry>
  /** Busca a prévia da URL se ainda não tem (ou se a última falha foi passageira). */
  ensure: (url: string) => void
  reset: () => void
}

/** Prévia dos links das mensagens, uma busca por URL na sessão (o servidor limita as buscas por pessoa). */
export const useLinkPreviewStore = create<LinkPreviewState>()((set, get) => ({
  entries: {},
  ensure: (url) => {
    const current = get().entries[url]
    if (current && current.status !== 'error') return
    const put = (entry: LinkPreviewEntry): void => set((s) => ({ entries: { ...s.entries, [url]: entry } }))
    put({ status: 'loading' })
    getLinkPreview(url)
      .then((preview) => put(preview ? { status: 'ready', preview } : { status: 'none' }))
      .catch(() => put({ status: 'error' }))
  },
  reset: () => set({ entries: {} })
}))
