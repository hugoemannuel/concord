import type { CreditsEntry, CreditsPeer, CreditsView } from '../api/creditos'

// Textos e formatos do extrato (cópia adaptada do desktop; sem Intl para não depender do Hermes).

/** A seção aparece com os créditos ligados ou para quem já tem saldo ou histórico (como no desktop). */
export function sectionVisible(v: CreditsView | null): boolean {
  if (!v) return false
  return v.enabled || v.balance_cents !== 0 || v.entries.length > 0
}

/** 123456 → "R$ 1.234,56"; -400 → "-R$ 4,00". */
export function formatBRL(cents: number): string {
  const abs = Math.abs(Math.round(cents))
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${cents < 0 ? '-' : ''}R$ ${reais},${String(abs % 100).padStart(2, '0')}`
}

/** Valor do extrato: entrada com "+", saída com "-". */
export const signedBRL = (cents: number): string => `${cents > 0 ? '+' : ''}${formatBRL(cents)}`

const two = (n: number): string => String(n).padStart(2, '0')

/** "dd/mm/aaaa hh:mm" no fuso do aparelho. */
export function entryDate(iso: string): string {
  const d = new Date(iso)
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`
}

const METHOD_LABEL: Record<string, string> = { pix: 'Recarga por Pix', card: 'Recarga por cartão', crypto: 'Recarga por cripto' }

const KIND_LABEL: Record<string, string> = {
  estorno: 'Estorno',
  estorno_desfeito: 'Estorno desfeito',
  disputa: 'Pagamento contestado',
  disputa_ganha: 'Contestação resolvida a seu favor',
  gasto: 'Gasto',
  ajuste: 'Ajuste'
}

const PEER_LABEL: Record<string, string> = { transferencia_enviada: 'Presente para', transferencia_recebida: 'Presente de', presente: 'Presente de' }

export function peerName(peer: CreditsPeer | null | undefined): string {
  if (!peer) return 'alguém que saiu da Salinha'
  return peer.display_name || peer.username
}

/** Descrição de uma linha do extrato. */
export function entryLabel(e: CreditsEntry): string {
  if (PEER_LABEL[e.kind]) return `${PEER_LABEL[e.kind]} ${peerName(e.peer)}`
  if (e.kind === 'recarga' && e.partial && e.method === 'crypto') return 'Recarga por cripto (parcial)'
  if (e.kind === 'recarga') return METHOD_LABEL[e.method] ?? 'Recarga'
  if (e.kind === 'gasto' || e.kind === 'ajuste') return e.description || KIND_LABEL[e.kind]
  return KIND_LABEL[e.kind] ?? e.description
}
