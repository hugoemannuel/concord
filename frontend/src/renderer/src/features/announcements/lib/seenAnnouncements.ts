// Anúncios já vistos neste aparelho (ADR 0092): um array JSON de ids.

export const SEEN_KEY = 'salinha.announcements.seen'

/** Ids vistos; valor estragado ou storage bloqueado contam como nenhum. */
export function readSeenAnnouncements(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(parsed) && parsed.every((id) => typeof id === 'string') ? parsed : []
  } catch {
    return []
  }
}

/** Outra aba do app web marcou um visto. Devolve a função que desliga. */
export function onSeenElsewhere(win: EventTarget, onChange: (seen: string[]) => void): () => void {
  const onStorage = (e: Event): void => {
    if ((e as StorageEvent).key === SEEN_KEY) onChange(readSeenAnnouncements())
  }
  win.addEventListener('storage', onStorage)
  return () => win.removeEventListener('storage', onStorage)
}

/** Marca como visto; se o storage falhar, o anúncio pode voltar numa próxima abertura. */
export function markAnnouncementSeen(id: string): void {
  const seen = readSeenAnnouncements()
  if (seen.includes(id)) return
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]))
  } catch (err) {
    console.error('[announcements] não deu para gravar o visto:', err)
  }
}
