import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import {
  fetchNameVote,
  removeName,
  requestNameVoteInvite,
  suggestName,
  unvoteName,
  voteName,
  type NameTally,
  type NameVoteView
} from '../api/nameVote'
import { EMPTY_NAME, errorMessage, suggestMessage, type SortMode } from '../lib/nameVote'

interface NameVoteState {
  /** null: sem votação ligada (ou ainda não carregou). */
  view: NameVoteView | null
  loaded: boolean
  sort: SortMode
  /** A janela está na tela (pelo cartão, pelo link do convite ou sozinha, na primeira vez). */
  open: boolean
  /** Fim da votação cuja janela já foi fechada nesta sessão: não abre sozinha de novo. */
  dismissed: string | null
  /** Retorno do último envio (sugestão ou erro). */
  message: string | null
  busy: boolean
  load: () => Promise<void>
  suggest: (name: string) => Promise<boolean>
  vote: (id: string) => Promise<void>
  unvote: () => Promise<void>
  remove: (id: string) => Promise<void>
  setSort: (mode: SortMode) => void
  show: () => void
  hide: () => void
  applyTally: (tally: NameTally) => void
  reset: () => void
}

const INITIAL = { view: null, loaded: false, sort: 'top' as SortMode, open: false, dismissed: null as string | null, message: null, busy: false }

type Set = (partial: Partial<NameVoteState> | ((s: NameVoteState) => Partial<NameVoteState>)) => void

/** Quem ainda não votou nem sugeriu ganha o convite na DM (o servidor manda uma vez só). */
function inviteIfNew(view: NameVoteView | null): void {
  if (!view || view.closed || view.my_vote || view.my_suggestions > 0) return
  requestNameVoteInvite().catch(() => {})
}

/** Erro do envio: texto para a pessoa; votação encerrada fecha a tela. */
function failed(set: Set, err: unknown): void {
  const code = err instanceof ApiError ? err.code : undefined
  if (code === 'closed') set((s) => ({ view: s.view && { ...s.view, closed: true } }))
  set({ message: errorMessage(code) })
}

/** Roda um envio que devolve a visão nova; false se falhou. */
async function send(set: Set, call: () => Promise<NameVoteView>): Promise<boolean> {
  set({ busy: true })
  try {
    set({ view: await call(), message: null })
    return true
  } catch (err) {
    failed(set, err)
    return false
  } finally {
    set({ busy: false })
  }
}

// Adaptado do desktop (frontend/.../features/namevote/store/nameVoteStore.ts).
export const useNameVoteStore = create<NameVoteState>()((set) => ({
  ...INITIAL,

  load: async () => {
    try {
      const view = await fetchNameVote()
      set({ view, loaded: true })
      inviteIfNew(view)
    } catch (err) {
      console.error('[nameVoteStore] load failed:', err)
    }
  },

  suggest: async (raw) => {
    const name = raw.trim()
    if (!name) {
      set({ message: EMPTY_NAME })
      return false
    }
    set({ busy: true })
    try {
      const res = await suggestName(name)
      // Repetido: mostra o nome como está na lista (com a grafia de quem sugeriu).
      const shown = res.view.options.find((o) => o.id === res.option_id)?.name ?? name
      set({
        view: res.view,
        message: suggestMessage(res.outcome, shown),
        sort: res.outcome === 'added' ? 'new' : 'top'
      })
      return true
    } catch (err) {
      failed(set, err)
      return false
    } finally {
      set({ busy: false })
    }
  },

  vote: async (id) => void (await send(set, () => voteName(id))),
  unvote: async () => void (await send(set, unvoteName)),
  remove: async (id) => void (await send(set, () => removeName(id))),
  setSort: (sort) => set({ sort }),
  show: () => set({ open: true }),
  hide: () => set((s) => ({ open: false, message: null, dismissed: s.view?.ends_at ?? null })),

  applyTally: (tally) =>
    set((s) => {
      if (!s.view) return {}
      const kept = tally.options.some((o) => o.id === s.view?.my_vote)
      return { view: { ...s.view, ...tally, my_vote: kept ? s.view.my_vote : null } }
    }),

  reset: () => set(INITIAL)
}))

/** Abre a janela; false quando não há votação ligada (o link segue para o navegador). */
export function openNameVote(): boolean {
  const { view, show } = useNameVoteStore.getState()
  if (view) show()
  return view !== null
}
