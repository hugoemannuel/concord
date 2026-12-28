import * as SecureStore from 'expo-secure-store'

// Última versão cujas novidades a pessoa já viu, neste aparelho (ADR 0066).

export const SEEN_VERSION_KEY = 'salinha.changelog.seen'

export async function readSeenVersion(): Promise<string | null> {
  try {
    return (await SecureStore.getItemAsync(SEEN_VERSION_KEY)) ?? null
  } catch {
    return null
  }
}

/** Se o armazenamento falhar, as novidades voltam na próxima abertura. */
export async function writeSeenVersion(version: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(SEEN_VERSION_KEY, version)
  } catch (err) {
    console.error('[changelog] não deu para gravar a versão vista:', err)
  }
}
