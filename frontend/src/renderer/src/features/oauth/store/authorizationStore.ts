import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { serverErrorText } from '../../../shared/lib/serverErrorText'
import { programReturnUrl } from '../../../../../shared/programReturnUrl'
import { decideAuthorization, describeAuthorization, type Proposal } from '../api/authorization'
import type { AuthorizeRequest } from '../lib/authorizeRequest'
import { returnToProgram } from '../lib/returnToProgram'

interface Failure {
  message: string
  /** Para onde a pessoa pode voltar, com um clique dela; null = não há. */
  returnUrl: string | null
  retry: boolean
}

export type AuthorizationView =
  | { kind: 'loading' }
  | { kind: 'ready'; proposal: Proposal }
  | ({ kind: 'error' } & Failure)
  | { kind: 'done'; approved: boolean; returned: boolean }

interface AuthorizationState {
  request: AuthorizeRequest | null
  view: AuthorizationView
  /** Permissões marcadas. */
  granted: string[]
  sending: 'approve' | 'deny' | null
  /** A decisão não chegou ao servidor: aviso em cima dos botões. */
  notice: string | null
  load: (request: AuthorizeRequest) => Promise<void>
  toggle: (id: string) => void
  decide: (approve: boolean) => Promise<void>
}

const OFFLINE = 'Não deu para falar com a Salinha. Confira a internet e tente de novo.'

function failureOf(err: unknown): Failure {
  const message = serverErrorText(err, OFFLINE)
  if (!(err instanceof ApiError) || err.status !== 400) {
    return { message, returnUrl: null, retry: true }
  }
  return {
    message,
    returnUrl: programReturnUrl(err.body.redirect_to),
    // A ficha do programa não respondeu agora: o pedido em si pode estar certo.
    retry: err.code === 'client_unavailable'
  }
}

/** O pedido aberto na página /autorizar: carregar, marcar permissões e decidir. */
export const useAuthorizationStore = create<AuthorizationState>()((set, get) => ({
  request: null,
  view: { kind: 'loading' },
  granted: [],
  sending: null,
  notice: null,

  load: async (request) => {
    set({ request, view: { kind: 'loading' }, granted: [], sending: null, notice: null })
    const current = (): boolean => get().request === request
    try {
      const proposal = await describeAuthorization(request)
      if (current()) {
        set({ view: { kind: 'ready', proposal }, granted: proposal.scopes.map((s) => s.id) })
      }
    } catch (err) {
      if (current()) set({ view: { kind: 'error', ...failureOf(err) } })
    }
  },

  toggle: (id) =>
    set(({ granted }) => ({
      granted: granted.includes(id) ? granted.filter((g) => g !== id) : [...granted, id]
    })),

  decide: async (approve) => {
    const { request, granted, sending } = get()
    if (!request || sending || (approve && granted.length === 0)) return
    set({ sending: approve ? 'approve' : 'deny', notice: null })
    try {
      const { redirect_to } = await decideAuthorization(request, approve, approve ? granted : [])
      const returned = await returnToProgram(redirect_to)
      set({ sending: null, view: { kind: 'done', approved: approve, returned } })
    } catch (err) {
      const failure = failureOf(err)
      set({
        sending: null,
        ...(failure.retry
          ? { notice: failure.message }
          : { view: { kind: 'error' as const, ...failure } })
      })
    }
  }
}))
