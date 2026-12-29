import { create } from 'zustand'

/** Transmissões de tela da chamada: quem está transmitindo, se eu estou e as que estou assistindo. */
interface ScreenShareState {
  /** Ids de quem está transmitindo a tela (eu inclusive). */
  sharers: string[]
  /** Eu estou transmitindo a minha tela. */
  sharing: boolean
  /** Quem estou assistindo, na ordem em que abri. */
  watching: string[]
  /** A que aparece grande; null = todas lado a lado. */
  focused: string | null
  setSharers: (sharers: string[]) => void
  setSharing: (sharing: boolean) => void
  setWatching: (userIds: string[]) => void
  setFocused: (userId: string | null) => void
  reset: () => void
}

/** Lado a lado continua assim; a grande que acabou dá lugar à última que abri. */
function resolveFocus(focused: string | null, watching: string[]): string | null {
  if (focused === null || watching.includes(focused)) return focused
  return watching.at(-1) ?? null
}

/** A transmissão da miniatura: a grande ou, lado a lado, a última que abri. */
export const mainScreen = ({ focused, watching }: Pick<ScreenShareState, 'focused' | 'watching'>): string | null => focused ?? watching.at(-1) ?? null

const IDLE = { sharers: [], sharing: false, watching: [], focused: null }

export const useScreenShareStore = create<ScreenShareState>()((set) => ({
  ...IDLE,
  // A transmissão que eu assistia acabou: ela sai da tela sozinha.
  setSharers: (sharers) =>
    set((s) => {
      const watching = s.watching.filter((id) => sharers.includes(id))
      return { sharers, watching, focused: resolveFocus(s.focused, watching) }
    }),
  setSharing: (sharing) => set({ sharing }),
  // A que acabei de abrir já aparece grande.
  setWatching: (watching) =>
    set((s) => {
      const opened = watching.find((id) => !s.watching.includes(id))
      return { watching, focused: opened ?? resolveFocus(s.focused, watching) }
    }),
  setFocused: (focused) => set({ focused }),
  reset: () => set(IDLE)
}))
