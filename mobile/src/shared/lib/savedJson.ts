import * as SecureStore from 'expo-secure-store'

// Escolhas da pessoa salvas só neste aparelho, em JSON.

/** O que está guardado, ou null (nunca salvo, texto estragado ou Keystore fora do ar). */
export async function loadJson(key: string): Promise<unknown> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(key)) ?? 'null') as unknown
  } catch {
    return null
  }
}

/** Sem Keystore a escolha só vale até fechar o app. */
export async function saveJson(key: string, value: unknown): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, JSON.stringify(value))
  } catch {
    // Fica só em memória.
  }
}
