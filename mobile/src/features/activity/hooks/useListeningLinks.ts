import { useEffect, useRef } from 'react'
import { Linking } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { fetchDirectLinks } from '../api/listeningLinks'
import type { ListeningActivity } from '../lib/friendActivity'
import { listeningLinks, withDirectLinks, type DirectLinks, type ListeningLink } from '../lib/listeningLinks'

/** Quanto o toque espera pelo link direto da faixa antes de abrir a busca (como no desktop). */
const DIRECT_WAIT_MS = 3000

/** Os serviços da faixa: a busca dos links diretos começa ao abrir, e o toque abre a faixa (ou a busca por ela). */
export function useListeningLinks(listening: ListeningActivity): { links: ListeningLink[]; open: (link: ListeningLink) => Promise<void> } {
  const { title, artist } = listening
  const pending = useRef<Promise<DirectLinks>>(Promise.resolve({}))
  useEffect(() => {
    pending.current = fetchDirectLinks(title, artist).catch(() => ({}))
  }, [title, artist])
  const links = listeningLinks(listening)
  const open = async (link: ListeningLink): Promise<void> => {
    const timeout = new Promise<DirectLinks>((resolve) => setTimeout(() => resolve({}), DIRECT_WAIT_MS))
    const [found] = withDirectLinks([link], await Promise.race([pending.current, timeout]))
    await Linking.openURL(found!.url).catch(() => showToast('Não foi possível abrir o link.', 'error'))
  }
  return { links, open }
}
