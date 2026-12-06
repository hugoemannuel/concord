/**
 * Regras de valor e textos dos pontos comprados (os limites vêm do servidor:
 * internal/creditos, que guarda em centavos: 1 ponto = 100).
 */
import type {
  Coin,
  CreditsBlocked,
  CreditsEntry,
  CreditsPeer,
  CreditsView,
  PayInfo,
  TopUp
} from '../api/creditos'
import { formatPontos, pontosNumero } from './pontos'

/** O preço (o que se paga) continua em reais. */
export { formatBRL } from './pontos'

/**
 * Pontos digitados em "Outro", em centavos (1 ponto = 100): só inteiros,
 * como "10", "1.000", " 25 " e "25 pontos". Vazio, ilegível, zero, com
 * centavos ou com "R$" dá null. Os limites ficam com o amountError.
 */
export function parseAmount(raw: string): number | null {
  const clean = raw.replace(/pontos?$/i, '').replace(/\s/g, '')
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(clean)) return null
  const cents = Number(clean.replace(/\./g, '')) * 100
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null
}

/** Erro do "Outro": fora de min a max pontos, com centavos ou ilegível. */
export function amountError(cents: number | null, min: number, max: number): string | null {
  if (cents !== null && cents >= min && cents <= max) return null
  return `Escolha um número inteiro de ${pontosNumero(min)} a ${pontosNumero(max)} pontos.`
}

const DATE = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Sao_Paulo'
})

/** "03/12/2026 12:05", no horário de Brasília. */
export function entryDate(iso: string): string {
  const p = Object.fromEntries(DATE.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`
}

/** Nome da moeda e da rede do pagamento em cripto, pela lista de moedas do servidor. */
export function payLabels(pay: PayInfo, coins: Coin[] | null): { coin: string; network: string } {
  const coin = coins?.find((c) => c.code === pay.currency)
  return {
    coin: coin?.label ?? pay.currency.toUpperCase(),
    network: coin?.network ?? pay.network.toUpperCase()
  }
}

const METHOD_LABEL: Record<string, string> = {
  pix: 'Compra por Pix',
  card: 'Compra por cartão',
  crypto: 'Compra por cripto'
}

const KIND_LABEL: Record<string, string> = {
  estorno: 'Estorno',
  estorno_desfeito: 'Estorno desfeito',
  disputa: 'Pagamento contestado',
  disputa_ganha: 'Contestação resolvida a seu favor',
  gasto: 'Gasto',
  ajuste: 'Ajuste'
}

/**
 * Presente (enviado do saldo ou comprado): o texto com o nome da outra
 * pessoa. Os tipos gravados seguem os de antes; só o texto é um só.
 */
const PEER_LABEL: Record<string, string> = {
  transferencia_enviada: 'Presente para',
  transferencia_recebida: 'Presente de',
  presente: 'Presente de'
}

/** Palpites: o tipo, e a pergunta depois dos dois-pontos (ela vem na descrição). */
const PALPITE_LABEL: Record<string, string> = {
  palpite_aposta: 'Palpite',
  palpite_premio: 'Palpite ganho',
  palpite_devolucao: 'Palpite cancelado',
  palpite_excedente: 'Sobra devolvida'
}

function palpiteLabel(e: CreditsEntry): string {
  const kind = PALPITE_LABEL[e.kind]
  return e.description ? `${kind}: ${e.description}` : kind
}

/** A outra pessoa do lançamento; conta excluída vira "alguém que saiu da Salinha". */
export function peerName(peer: CreditsPeer | null | undefined): string {
  if (!peer) return 'alguém que saiu da Salinha'
  return peer.display_name || peer.username
}

/** Descrição de uma linha do extrato. */
export function entryLabel(e: CreditsEntry): string {
  if (PEER_LABEL[e.kind]) return `${PEER_LABEL[e.kind]} ${peerName(e.peer)}`
  if (PALPITE_LABEL[e.kind]) return palpiteLabel(e)
  if (e.kind === 'recarga' && e.partial && e.method === 'crypto')
    return 'Compra por cripto (parcial)'
  if (e.kind === 'recarga') return METHOD_LABEL[e.method] ?? 'Compra'
  if (e.kind === 'gasto' || e.kind === 'ajuste') return e.description || KIND_LABEL[e.kind]
  return KIND_LABEL[e.kind] ?? e.description
}

const BLOCKED: Record<string, string> = {
  email: 'Confirme seu e-mail para comprar pontos.',
  guest: 'Contas de convidado não podem comprar pontos.',
  bot: 'Bots não podem comprar pontos.'
}

export function blockedMessage(b: CreditsBlocked): string {
  return BLOCKED[b] ?? ''
}

const ERRORS: Record<string, string> = {
  invalid_amount: 'Escolha um número inteiro de 5 a 1.000 pontos.',
  too_many_pending:
    'Você já tem 3 pagamentos pendentes. Veja em Pagamentos pendentes: continue ou cancele um deles.',
  below_minimum: 'Esse valor está abaixo do mínimo dessa moeda.',
  invalid_coin: 'Escolha uma das moedas da lista.',
  not_eligible: 'Sua conta ainda não pode comprar pontos.',
  disabled: 'A compra de pontos está desligada no momento.',
  not_found: 'Não achamos essa compra.',
  not_friend: 'Vocês precisam ser amigos para enviar um presente.',
  recipient_not_eligible: 'Essa conta ainda não pode receber pontos.'
}

/** Texto do erro do servidor (pelo `code`); sem código conhecido, o genérico. */
export function errorMessage(code?: string): string {
  return (
    (code && ERRORS[code]) || 'Não deu para abrir o pagamento agora. Tente de novo em instantes.'
  )
}

/** A seção aparece com a compra ligada, ou se a pessoa ainda tem saldo ou extrato. */
export function sectionVisible(v: CreditsView | null): boolean {
  if (!v) return false
  return v.enabled || v.balance_cents !== 0 || v.entries.length > 0
}

/** "USDT (rede BSC)"; moeda com rede própria (Bitcoin, Ethereum, Monero) fica só com o nome. */
export function coinLabel(c: Coin): string {
  if (!c.network || c.network === c.label) return c.label
  return `${c.label} (rede ${c.network})`
}

export const EXPIRED_MESSAGE = 'O prazo desse pagamento acabou. É só gerar outro.'
export const PARTIAL_MESSAGE = 'Recebemos menos do que o combinado. Fale com a gente para resolver.'

/** Cripto que chegou a menos e entrou pela metade (o proporcional ao que chegou). */
export function creditedPartially(t: TopUp): boolean {
  const credited = t.credited_cents ?? 0
  return t.reason === 'partial' && t.status === 'paid' && credited > 0 && credited < t.amount_cents
}

/** O aviso da cripto que chegou a menos: quanto entrou, ou o texto de quando nada entrou. */
export function partialNotice(t: TopUp): string {
  if (!creditedPartially(t)) return PARTIAL_MESSAGE
  return `Chegou menos do que o combinado: entraram ${pontosNumero(t.credited_cents ?? 0)} de ${formatPontos(t.amount_cents)}.`
}
