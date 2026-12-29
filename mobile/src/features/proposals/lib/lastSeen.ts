import * as SecureStore from 'expo-secure-store'

// Última visita ao quadro neste aparelho, por conta (no desktop, no localStorage).

const keyOf = (userId: string): string => `salinha.proposals.lastSeen.${userId}`

/** Momento da última visita (ms); null se nunca abriu ou se o aparelho não deixa ler. */
export async function readLastSeen(userId: string): Promise<number | null> {
  try {
    const raw = await SecureStore.getItemAsync(keyOf(userId))
    const value = raw ? Number(raw) : NaN
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

/** Sem armazenamento, a visita vale só até fechar o app. */
export async function writeLastSeen(userId: string, value: number): Promise<void> {
  try {
    await SecureStore.setItemAsync(keyOf(userId), String(value))
  } catch {
    // Fica só na memória.
  }
}
