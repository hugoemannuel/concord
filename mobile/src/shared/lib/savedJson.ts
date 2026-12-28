import * as SecureStore from 'expo-secure-store'

/** Um valor pequeno guardado neste aparelho; vazio ou estragado, null. Leitura síncrona: serve de estado inicial. Nunca lança. */
export function readSavedJson(key: string): unknown {
  try {
    return JSON.parse(SecureStore.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** Guarda para a próxima abertura; null apaga. Sem Keystore, o app segue sem guardar. */
export function writeSavedJson(key: string, value: unknown): void {
  const saving = value === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, JSON.stringify(value))
  // No Jest o módulo é falso e não devolve promessa.
  Promise.resolve(saving).catch(() => undefined)
}
