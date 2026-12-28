// Cópia do desktop (frontend/src/renderer/src/features/creditos/lib/presentesRecebidos.ts): mantenha os dois iguais.
/** Textos e regras do aviso de presente recebido ("Você ganhou um presente!"). */
import type { CreditsEntry } from '../api/creditos'
import { peerName } from './creditos'
import { formatPontos } from './pontos'

/** Título da janela: um presente ou vários. */
export function giftsTitle(n: number): string {
  return n === 1 ? 'Você ganhou um presente!' : `Você ganhou ${n} presentes!`
}

/** O nome no começo da frase (o de conta excluída vem em minúscula). */
const sentenceName = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1)

/** Quem enviou, como o avatar mostra (id null: a conta saiu da Salinha). */
export interface GiftSender {
  id: string | null
  name: string
  avatarUrl: string | null
}

export function giftSender(g: CreditsEntry): GiftSender {
  const name = peerName(g.peer)
  if (!g.peer) return { id: null, name: sentenceName(name), avatarUrl: null }
  return { id: g.peer.id, name, avatarUrl: g.peer.avatar_url || null }
}

/** "Bia te enviou 10 pontos." */
export function giftLine(g: CreditsEntry): string {
  return `${giftSender(g).name} te enviou ${formatPontos(g.amount_cents)}.`
}

/** Junta os presentes sem repetir (pelo id do lançamento), o mais novo primeiro. */
export function mergeGifts(current: CreditsEntry[], incoming: CreditsEntry[]): CreditsEntry[] {
  const byId = new Map<number, CreditsEntry>()
  for (const g of [...current, ...incoming]) byId.set(g.id, g)
  return [...byId.values()].sort((a, b) => b.id - a.id)
}
