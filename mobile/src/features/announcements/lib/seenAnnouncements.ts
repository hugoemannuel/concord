import * as SecureStore from 'expo-secure-store'

// Anúncios já vistos neste aparelho (ADR 0092): um array JSON de ids.

export const SEEN_KEY = 'salinha.announcements.seen'

/** Ids vistos; valor estragado ou erro do armazenamento contam como nenhum. */
export async function readSeenAnnouncements(): Promise<string[]> {
  try {
    const parsed: unknown = JSON.parse((await SecureStore.getItemAsync(SEEN_KEY)) ?? '[]')
    return Array.isArray(parsed) && parsed.every((id) => typeof id === 'string') ? parsed : []
  } catch {
    return []
  }
}

/** Marca como visto; se o armazenamento falhar, o anúncio pode voltar numa próxima abertura. */
export async function markAnnouncementSeen(id: string): Promise<void> {
  const seen = await readSeenAnnouncements()
  if (seen.includes(id)) return
  try {
    await SecureStore.setItemAsync(SEEN_KEY, JSON.stringify([...seen, id]))
  } catch (err) {
    console.error('[announcements] não deu para gravar o visto:', err)
  }
}
