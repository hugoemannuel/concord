import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { useAuthStore } from '../../auth/store/authStore'
import {
  createProposal,
  deleteProposal,
  listProposals,
  removeProposalVote,
  setGithubUsername,
  setProposalStatus,
  updateProposal,
  voteProposal,
  type Proposal,
  type ProposalStatus
} from '../api/proposals'
import { readLastSeen, writeLastSeen } from '../lib/lastSeen'
import { mergeProposal, moveProposal, restoreProposal } from '../lib/proposals'

// O quadro de propostas (o proposalStore do desktop, sem os comentários e as menções, que têm o próprio store).

interface ProposalState {
  proposals: Proposal[]
  isTech: boolean
  /** Só a primeira carga: reler com a lista na tela não volta ao "carregando". */
  loading: boolean
  /** O quadro já respondeu uma vez. */
  loaded: boolean
  /** A última leitura falhou. */
  failed: boolean
  /** Última visita ao quadro (ms); nulo até carregar. Os cards criados depois contam no selo. */
  lastSeenAt: number | null
  /** Usuário do GitHub de quem é do time tech (assignee das issues). */
  githubUsername: string | null
  fetchProposals: () => Promise<void>
  create: (title: string, description: string, imageIds: string[]) => Promise<void>
  update: (id: string, title: string, description: string, imageIds: string[]) => Promise<void>
  vote: (id: string, approve: boolean) => Promise<void>
  removeVote: (id: string) => Promise<void>
  /** `takeOver`: confirmou tirar o card do dev que estava com ele. */
  setStatus: (id: string, status: ProposalStatus, takeOver?: boolean) => Promise<void>
  saveGithubUsername: (username: string) => Promise<void>
  remove: (id: string) => Promise<void>
  markSeen: () => void
  /** Põe no quadro o card que veio da API ou do tempo real. */
  put: (p: Proposal) => void
  drop: (id: string) => void
  handleWsEvent: (event: WsEvent) => void
  reset: () => void
}

const EMPTY = {
  proposals: [] as Proposal[],
  isTech: false,
  loading: false,
  loaded: false,
  failed: false,
  lastSeenAt: null,
  githubUsername: null
}

export const useProposalStore = create<ProposalState>()((set, get) => {
  /** Primeira visita (sem nada salvo) começa agora: não acusa propostas antigas. */
  const ensureLastSeen = async (): Promise<void> => {
    const userId = useAuthStore.getState().user?.id
    if (get().lastSeenAt != null || !userId) return
    const sameSession = sessionGuard()
    const saved = await readLastSeen(userId)
    if (!sameSession() || get().lastSeenAt != null) return
    const seen = saved ?? Date.now()
    if (saved == null) void writeLastSeen(userId, seen)
    set({ lastSeenAt: seen })
  }

  return {
    ...EMPTY,
    fetchProposals: async () => {
      const sameSession = sessionGuard()
      if (!get().loaded) set({ loading: true })
      try {
        const board = await listProposals()
        if (!sameSession()) return
        set({
          proposals: Array.isArray(board.proposals) ? board.proposals : [],
          isTech: Boolean(board.is_tech),
          githubUsername: board.github_username ?? null,
          loaded: true,
          failed: false
        })
        await ensureLastSeen()
      } catch {
        if (sameSession()) set({ failed: true })
      } finally {
        if (get().loading) set({ loading: false })
      }
    },
    create: async (title, description, imageIds) => get().put(await createProposal(title, description, imageIds)),
    update: async (id, title, description, imageIds) => get().put(await updateProposal(id, title, description, imageIds)),
    vote: async (id, approve) => get().put(await voteProposal(id, approve)),
    removeVote: async (id) => {
      const p = await removeProposalVote(id)
      // A resposta já vem sem o meu voto: força o nulo no merge.
      set({ proposals: get().proposals.map((x) => (x.id === id ? { ...p, my_vote: null } : x)) })
    },
    setStatus: async (id, status, takeOver = false) => {
      // O card muda de coluna antes da resposta; se o servidor recusar, ele volta como estava.
      const previous = get().proposals.find((p) => p.id === id)
      if (previous) set({ proposals: moveProposal(get().proposals, id, status) })
      try {
        get().put(await setProposalStatus(id, status, takeOver))
      } catch (err) {
        if (previous) set({ proposals: restoreProposal(get().proposals, previous) })
        throw err
      }
    },
    saveGithubUsername: async (username) => set({ githubUsername: await setGithubUsername(username) }),
    remove: async (id) => {
      await deleteProposal(id)
      get().drop(id)
    },
    markSeen: () => {
      const userId = useAuthStore.getState().user?.id
      if (!userId) return
      const now = Date.now()
      void writeLastSeen(userId, now)
      set({ lastSeenAt: now })
    },
    put: (p) => set({ proposals: mergeProposal(get().proposals, p) }),
    drop: (id) => set({ proposals: get().proposals.filter((p) => p.id !== id) }),
    handleWsEvent: (event) => {
      const id = (event.payload as { id?: string } | undefined)?.id
      if (!id) return
      if (event.type === 'proposal:delete') get().drop(id)
      if (event.type === 'proposal:create' || event.type === 'proposal:update') get().put(event.payload as Proposal)
    },
    reset: () => set(EMPTY)
  }
})
