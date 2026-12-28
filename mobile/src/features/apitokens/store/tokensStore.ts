// Cópia adaptada do desktop (frontend/src/renderer/src/features/apitokens/store/tokensStore.ts); aqui a lista também some ao trocar de conta.
import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { serverErrorText } from '../../../shared/lib/serverErrorText'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { Permission } from '../../oauth/api/authorization'
import { createToken, deleteToken, fetchTokens, type PersonalToken } from '../api/tokens'
import type { TokenDraft } from '../lib/tokenDraft'

export type CreateResult = { ok: true; token: string } | { ok: false; error: string }

interface TokensState {
  status: 'loading' | 'ready' | 'error'
  tokens: PersonalToken[]
  /** Todas as permissões que existem, para marcar. */
  permissions: Permission[]
  max: number
  load: () => Promise<void>
  /** O token vai só para quem chamou: nunca fica guardado aqui. */
  create: (draft: TokenDraft) => Promise<CreateResult>
  remove: (id: string) => Promise<void>
}

const EMPTY = { tokens: [], permissions: [], max: 0 }

/** Os tokens pessoais da conta. */
export const useTokensStore = create<TokensState>()((set) => ({
  status: 'loading',
  ...EMPTY,

  load: async () => {
    set({ status: 'loading', ...EMPTY })
    try {
      const { tokens, scopes, max } = await fetchTokens()
      set({ status: 'ready', tokens, permissions: scopes, max })
    } catch {
      set({ status: 'error' })
    }
  },

  create: async ({ name, scopes, expiresInDays }) => {
    try {
      const { token, credential } = await createToken({
        name: name.trim(),
        scopes,
        expires_in_days: expiresInDays
      })
      set((s) => ({ tokens: [credential, ...s.tokens] }))
      return { ok: true, token }
    } catch (err) {
      return {
        ok: false,
        error: serverErrorText(
          err,
          'Não deu para criar o token. Confira a internet e tente de novo.'
        )
      }
    }
  },

  remove: async (id) => {
    try {
      await deleteToken(id)
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 404) {
        showToast(serverErrorText(err, 'Não deu para apagar. Tente de novo.'), 'error')
        return
      }
    }
    set((s) => ({ tokens: s.tokens.filter((t) => t.id !== id) }))
  }
}))

// Trocou de conta: a lista da anterior não fica na memória.
useAuthStore.subscribe((now, before) => {
  if (now.user?.id !== before.user?.id) useTokensStore.setState({ status: 'loading', ...EMPTY })
})
