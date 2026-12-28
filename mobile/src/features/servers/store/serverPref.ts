import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

interface ServerPrefState<T> {
  /** O que já foi lido ou mudado nesta sessão. */
  byKey: Record<string, T>
  set: (userId: string, serverId: string, value: T) => void
}

/** Preferência de cada pessoa em cada servidor, guardada neste aparelho (no desktop, o localStorage). */
export function createServerPref<T>(name: string, fallback: T, isValid: (value: unknown) => value is T) {
  const keyOf = (userId: string, serverId: string): string => `${name}.${userId}.${serverId}`
  // Cada chave é lida do aparelho uma vez só: a lista de canais pergunta a cada desenho.
  const saved = new Map<string, T>()
  const read = (key: string): T => {
    if (!saved.has(key)) {
      const value = readSavedJson(key)
      saved.set(key, isValid(value) ? value : fallback)
    }
    return saved.get(key) as T
  }
  const useStore = create<ServerPrefState<T>>()((set) => ({
    byKey: {},
    set: (userId, serverId, value) => {
      const key = keyOf(userId, serverId)
      set((s) => ({ byKey: { ...s.byKey, [key]: value } }))
      writeSavedJson(key, value)
    }
  }))
  const get = (userId: string | undefined, serverId: string | undefined): T => {
    if (!userId || !serverId) return fallback
    const key = keyOf(userId, serverId)
    return useStore.getState().byKey[key] ?? read(key)
  }
  return {
    get,
    set: (userId: string, serverId: string, value: T): void => useStore.getState().set(userId, serverId, value),
    /** O valor de agora, que redesenha a tela quando muda. */
    useValue: (userId: string | undefined, serverId: string | undefined): T => useStore(() => get(userId, serverId))
  }
}
