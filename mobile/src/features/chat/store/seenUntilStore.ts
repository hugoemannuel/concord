import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha.seen-until'

interface SeenUntilState {
  /** Por servidor: a hora (do servidor) da última mensagem que este aparelho já contou ou mostrou. */
  byServer: Record<string, string>
  /** Só anda para a frente. */
  advance: (serverId: string, at: string) => void
  /** Não é mais meu servidor: se eu voltar, conta dali em diante. */
  forget: (serverId: string) => void
  /** Guarda neste aparelho, junto com as não lidas: um depende do outro. */
  save: () => void
  reset: () => void
}

function savedMarks(): Record<string, string> {
  const saved = readSavedJson(KEY)
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(Object.entries(saved).filter(([, at]) => typeof at === 'string' && Number.isFinite(Date.parse(at))))
}

/** De onde recomeçar a conta das não lidas quando a conexão volta (unreadCatchUp). */
export const useSeenUntilStore = create<SeenUntilState>()((set, get) => ({
  byServer: savedMarks(),
  advance: (serverId, at) => {
    const known = get().byServer[serverId]
    if (known && Date.parse(known) >= Date.parse(at)) return
    set((s) => ({ byServer: { ...s.byServer, [serverId]: at } }))
  },
  forget: (serverId) =>
    set((s) => {
      const { [serverId]: _left, ...byServer } = s.byServer
      return { byServer }
    }),
  save: () => writeSavedJson(KEY, get().byServer),
  reset: () => {
    set({ byServer: {} })
    writeSavedJson(KEY, null)
  }
}))
