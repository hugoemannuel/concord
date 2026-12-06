import type { CreditsEntry, CreditsPeer, CreditsView } from '../api/creditos'

// Textos e formatos dos pontos e do extrato (cópia adaptada do desktop; sem Intl para não depender do Hermes).

/** A seção aparece com os créditos ligados ou para quem já tem saldo ou histórico (como no desktop). */
export function sectionVisible(v: CreditsView | null): boolean {
  if (!v) return false
  return v.enabled || v.balance_cents !== 0 || v.entries.length > 0
}

const MINUS = '\u2212'

/** Pontos na tela (R$ 1 = 1 ponto; o servidor guarda centavos): 11258 → "112,58", 100000 → "1.000", -1000 → "−10". */
export function pontosNumero(cents: number): string {
  const abs = Math.abs(Math.round(cents))
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const frac = abs % 100
  const text = frac === 0 ? whole : `${whole},${String(frac).padStart(2, '0').replace(/0$/, '')}`
  return cents < 0 ? `${MINUS}${text}` : text
}

/** "1 ponto", "−1 ponto"; o resto no plural ("0 pontos", "3,5 pontos"). */
export const formatPontos = (cents: number): string => `${pontosNumero(cents)} ${Math.abs(cents) === 100 ? 'ponto' : 'pontos'}`

/** Valor do extrato: entrada com "+", saída com "−". */
export const signedPontos = (cents: number): string => `${cents > 0 ? '+' : ''}${formatPontos(cents)}`

const two = (n: number): string => String(n).padStart(2, '0')

/** "dd/mm/aaaa hh:mm" no fuso do aparelho. */
export function entryDate(iso: string): string {
  const d = new Date(iso)
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`
}

const METHOD_LABEL: Record<string, string> = { pix: 'Compra por Pix', card: 'Compra por cartão', crypto: 'Compra por cripto' }

const KIND_LABEL: Record<string, string> = {
  estorno: 'Estorno',
  estorno_desfeito: 'Estorno desfeito',
  disputa: 'Pagamento contestado',
  disputa_ganha: 'Contestação resolvida a seu favor',
  gasto: 'Gasto',
  ajuste: 'Ajuste'
}

const PEER_LABEL: Record<string, string> = { transferencia_enviada: 'Presente para', transferencia_recebida: 'Presente de', presente: 'Presente de' }

/** Palpites: o tipo, e a pergunta depois dos dois-pontos (ela vem na descrição). */
const PALPITE_LABEL: Record<string, string> = {
  palpite_aposta: 'Palpite',
  palpite_premio: 'Palpite ganho',
  palpite_devolucao: 'Palpite cancelado',
  palpite_excedente: 'Sobra devolvida'
}

export function peerName(peer: CreditsPeer | null | undefined): string {
  if (!peer) return 'alguém que saiu da Salinha'
  return peer.display_name || peer.username
}

/** Descrição de uma linha do extrato. */
export function entryLabel(e: CreditsEntry): string {
  if (PEER_LABEL[e.kind]) return `${PEER_LABEL[e.kind]} ${peerName(e.peer)}`
  if (PALPITE_LABEL[e.kind]) return e.description ? `${PALPITE_LABEL[e.kind]}: ${e.description}` : PALPITE_LABEL[e.kind]
  if (e.kind === 'recarga' && e.partial && e.method === 'crypto') return 'Compra por cripto (parcial)'
  if (e.kind === 'recarga') return METHOD_LABEL[e.method] ?? 'Compra'
  if (e.kind === 'gasto' || e.kind === 'ajuste') return e.description || KIND_LABEL[e.kind]
  return KIND_LABEL[e.kind] ?? e.description
}
