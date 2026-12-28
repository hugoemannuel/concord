import { create } from 'zustand'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import type { Tokens } from '../../../shared/lib/authRefresh'
import type { CosmeticLook, NameplateMode } from '../../../shared/lib/cosmetics'
import type { ProfileSoundUrls } from '../../profile/lib/profileSound'
import type { ProfileAppearance } from '../../profile/lib/profileTypes'
import { clearTokens, loadTokens, saveTokens } from '../lib/secureTokens'

/** A própria conta (/users/me): com o e-mail. Só o que o app mobile usa por ora. */
export interface User extends ProfileAppearance, CosmeticLook, ProfileSoundUrls {
  id: string
  username: string
  display_name: string
  email: string
  /** false até a pessoa abrir o link do e-mail de confirmação. */
  email_verified?: boolean
  /** Quando a conta foi criada ("Membro desde"). */
  created_at?: string
  /** Quando o @ pode ser trocado de novo (uma troca a cada 7 dias); no passado ou ausente = livre. */
  username_change_available_at?: string | null
  /** O status que a pessoa escolheu (online, ausente, não perturbe, invisível). */
  status?: ChosenStatus
  nameplate_mode?: NameplateMode
  /** A imagem própria da faixa, guardada mesmo com outro modo ligado. */
  nameplate_custom_url?: string | null
  avatar_decoration_id?: string | null
}

/** guest: sem conta, só na call de um link de visitante (o resto do app fica fechado). */
export type AuthStatus = 'loading' | 'signedIn' | 'signedOut' | 'guest'

export const SESSION_EXPIRED_NOTICE = 'Sua sessão expirou'

interface AuthState {
  status: AuthStatus
  accessToken: string | null
  refreshToken: string | null
  user: User | null
  /** Aviso mostrado na tela de login (ex.: sessão expirada). */
  notice: string | null
  restore: () => Promise<void>
  signIn: (tokens: Tokens) => Promise<void>
  /** Visitante sem conta: vale até sair ou fechar o app (nada vai para o cofre do aparelho). */
  enterAsGuest: (accessToken: string, user: User) => void
  setTokens: (tokens: Tokens) => Promise<void>
  setUser: (user: User) => void
  signOut: () => Promise<void>
  expire: () => Promise<void>
}

/** Há com quem falar em tempo real: a conta logada ou o visitante sem conta na call. */
export const hasSession = ({ status }: Pick<AuthState, 'status'>): boolean => status === 'signedIn' || status === 'guest'

const SIGNED_OUT = { status: 'signedOut', accessToken: null, refreshToken: null, user: null } as const

export const useAuthStore = create<AuthState>()((set) => ({
  status: 'loading',
  accessToken: null,
  refreshToken: null,
  user: null,
  notice: null,
  restore: async () => {
    const { accessToken, refreshToken } = await loadTokens()
    if (accessToken && refreshToken) set({ status: 'signedIn', accessToken, refreshToken })
    else set(SIGNED_OUT)
  },
  signIn: async (tokens) => {
    await saveTokens(tokens)
    set({ status: 'signedIn', ...tokens, notice: null })
  },
  enterAsGuest: (accessToken, user) => set({ status: 'guest', accessToken, refreshToken: null, user, notice: null }),
  setTokens: async (tokens) => {
    await saveTokens(tokens)
    set(tokens)
  },
  setUser: (user) => set({ user }),
  signOut: async () => {
    await clearTokens()
    set({ ...SIGNED_OUT, notice: null })
  },
  expire: async () => {
    await clearTokens()
    set({ ...SIGNED_OUT, notice: SESSION_EXPIRED_NOTICE })
  }
}))
