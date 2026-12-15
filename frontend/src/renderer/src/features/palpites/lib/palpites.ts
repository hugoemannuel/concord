/**
 * Regras de tela dos palpites: prazos, textos e validação (o excesso e o
 * ganho líquido ficam em excedente.ts). Puro.
 */
import type {
  AutoMode,
  MyBet,
  OpenInput,
  Palpite,
  PalpiteBlocked,
  PalpiteMode,
  PalpiteOption
} from '../api/palpites'
import { keepCancelMine } from './cancelamento'
import { balanceOf } from './saldo'

export const QUESTION_MAX = 80
export const OPTION_MAX = 30

const ACTIVE: Palpite['status'][] = ['open', 'locked']

export const isActive = (p: Palpite): boolean => ACTIVE.includes(p.status)

export const optionLabel = (p: Palpite, option: PalpiteOption): string =>
  option === 'a' ? p.option_a : p.option_b

const pad = (n: number): string => String(n).padStart(2, '0')

/** "02:14" até `closesAt`; vencido ou ilegível, "00:00". */
export function timeLeft(closesAt: string, now: number): string {
  const ms = Date.parse(closesAt) - now
  const seconds = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`
}

const POINTS = new Intl.NumberFormat('pt-BR')

/** 1240 → "1.240" (pontos, nunca com símbolo de moeda). */
export const formatPoints = (n: number): string => POINTS.format(n)

/** "1.240 pts · 4 pessoas". */
export function totalsText(points: number, people: number): string {
  return `${formatPoints(points)} pts · ${people} ${people === 1 ? 'pessoa' : 'pessoas'}`
}

/**
 * Quem acertou recebeu mais do que pôs. Com pontos só no lado vencedor, o
 * prêmio é o próprio palpite de volta: não é "ganhou".
 */
export const wonMore = (my: MyBet): boolean => my.payout > my.points

function winnerText(deu: string, my: MyBet): string {
  if (wonMore(my)) return `${deu}! Você ganhou ${formatPoints(my.payout)} pontos.`
  return `${deu}! Você acertou e seus pontos voltaram.`
}

function resolvedText(p: Palpite): string {
  const deu = `Deu ${optionLabel(p, p.winner || 'a')}`
  if (!p.my) return `${deu}.`
  if (p.my.option === p.winner) return winnerText(deu, p.my)
  if (p.my.payout > 0) return `${deu}. Ninguém acertou e seus pontos voltaram.`
  return `${deu}. Não foi dessa vez.`
}

/**
 * O aviso do estado (vai no aria-live). Aberto não tem: a contagem
 * ("Palpites fecham em…") fica à parte para não ser lida a cada segundo.
 */
export function statusText(p: Palpite): string | null {
  if (p.status === 'locked') return 'Palpites fechados. Aguardando o resultado.'
  if (p.status === 'resolved') return resolvedText(p)
  if (p.status === 'cancelled') {
    return p.my ? 'Palpite cancelado. Seus pontos voltaram.' : 'Palpite cancelado.'
  }
  return null
}

/** Sem caracteres de controle nem invisíveis (zero-width etc.) e sem espaço nas pontas. */
export function cleanText(raw: string): string {
  return raw.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()
}

const length = (s: string): number => [...s].length

/** Erro da pergunta e das opções (já limpas por cleanText); null = ok. */
export function validQuestion(question: string, a: string, b: string): string | null {
  const [q, x, y] = [question, a, b].map(cleanText)
  if (!q) return 'Escreva a pergunta.'
  if (length(q) > QUESTION_MAX) return `A pergunta pode ter até ${QUESTION_MAX} caracteres.`
  if (!x || !y) return 'Escreva as duas opções.'
  if (length(x) > OPTION_MAX || length(y) > OPTION_MAX) {
    return `Cada opção pode ter até ${OPTION_MAX} caracteres.`
  }
  if (x.toLocaleLowerCase('pt-BR') === y.toLocaleLowerCase('pt-BR')) {
    return 'As duas opções precisam ser diferentes.'
  }
  return null
}

/** O que o formulário "Abrir palpite" tem preenchido. */
export interface PalpiteForm {
  question: string
  a: string
  b: string
  mode: PalpiteMode
  windowSeconds: number
}

/**
 * O pedido de abrir palpite a partir do formulário: o erro (problem) ou os
 * textos limpos. Modo automático que não está disponível (autoModes) vai
 * manual.
 */
export function palpiteFromForm(
  f: PalpiteForm,
  available: readonly AutoMode[]
): { problem: string; input: null } | { problem: null; input: Omit<OpenInput, 'sharer_id'> } {
  const problem = validQuestion(f.question, f.a, f.b)
  if (problem) return { problem, input: null }
  return {
    problem: null,
    input: {
      question: cleanText(f.question),
      option_a: cleanText(f.a),
      option_b: cleanText(f.b),
      mode: f.mode !== 'manual' && available.includes(f.mode) ? f.mode : 'manual',
      window_seconds: f.windowSeconds
    }
  }
}

/** "{nome} ganha essa?", cortando o nome para caber nos 80 caracteres. */
export function defaultQuestion(name: string): string {
  const suffix = ' ganha essa?'
  return [...name].slice(0, QUESTION_MAX - suffix.length).join('') + suffix
}

/** 180 → "3 min". */
export const windowLabel = (seconds: number): string => `${Math.round(seconds / 60)} min`

/** Valor digitado: inteiro positivo ("1.000" vale); o resto, null. */
export function parseStake(raw: string): number | null {
  const clean = raw.replace(/[\s.]/g, '')
  if (!/^\d+$/.test(clean)) return null
  const n = Number(clean)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

/** O mínimo de um palpite e o saldo exato (em centavos). Não há máximo por palpite. */
export interface StakeLimits {
  min: number
  balanceCents: number
}

/** Erro do valor do palpite (pontos inteiros); null = pode. */
export function stakeError(points: number | null, l: StakeLimits): string | null {
  if (points === null) return 'Use um número inteiro de pontos.'
  if (points < l.min) return `O mínimo é ${l.min} pontos por palpite.`
  if (points * 100 > l.balanceCents) return 'Você não tem pontos suficientes.'
  return null
}

export const NO_POINTS = 'Você ainda não tem pontos para palpitar.'

/** Tem pelo menos o mínimo de um palpite (abrir palpite não pede pontos). */
export const hasStakePoints = (v: {
  points: number
  balance_cents?: number
  min_stake: number
}): boolean => balanceOf(v) >= v.min_stake * 100

/** O palpite da live: o ativo; sem ativo, o mais recente dela (resultado). */
export function currentFor(list: Palpite[], sharerId: string): Palpite | null {
  const mine = list.filter((p) => p.sharer_id === sharerId)
  const active = mine.find(isActive)
  if (active) return active
  return mine.reduce<Palpite | null>(
    (best, p) => (!best || p.created_at > best.created_at ? p : best),
    null
  )
}

/**
 * Troca (ou acrescenta) pelo id; o evento da sala vem sem `my` (e sem o
 * `mine` do pedido de cancelamento): guarda o que havia.
 */
export function mergePalpite(list: Palpite[], next: Palpite): Palpite[] {
  const at = list.findIndex((p) => p.id === next.id)
  if (at < 0) return [...list, next]
  const merged = keepCancelMine(list[at], { ...next, my: next.my ?? list[at].my })
  return list.map((p, i) => (i === at ? merged : p))
}

/** O chip "Palpite" da live fica em destaque: há palpite aberto ou travado nela. */
export function chipActive(list: Palpite[] | undefined, sharerId: string): boolean {
  const p = currentFor(list ?? [], sharerId)
  return Boolean(p && isActive(p))
}

/** Travar, marcar resultado e cancelar: quem abriu ou quem transmite. */
export function canManage(p: Palpite, myId: string | undefined): boolean {
  return Boolean(myId) && (myId === p.opener_id || myId === p.sharer_id)
}

/**
 * Cancelar: quem modera a call sempre; quem abriu ou quem transmite também,
 * menos no LoL e no TFT depois que a partida foi achada (o servidor recusa).
 * No Dota 2 e no CS2 a partida só aparece no fim: segura a trava (cancelamento.ts).
 */
export function canCancel(p: Palpite, myId: string | undefined, canModerate: boolean): boolean {
  if (!myId) return false
  const matchFound = isAutoMode(p.mode) && p.auto?.state !== 'waiting'
  return canModerate || (!matchFound && canManage(p, myId))
}

const AUTO_MODES: AutoMode[] = ['lol', 'tft', 'dota', 'cs2']

/** O resultado vem sozinho (da Riot no LoL e no TFT; do histórico no Dota 2 e no CS2). */
export const isAutoMode = (mode: PalpiteMode): mode is AutoMode =>
  AUTO_MODES.includes(mode as AutoMode)

/** O resultado vem do histórico do jogador, depois que a partida acaba. */
export const isHistoryMode = (mode: PalpiteMode): boolean => mode === 'dota' || mode === 'cs2'

/** As regras do modo por histórico, para quem abre e para quem palpita. */
export const HISTORY_RULES =
  'O resultado sai alguns minutos depois que a partida acaba. A partida precisa começar em até 15 min, e o palpite é cancelado (os pontos voltam) se os palpites ficarem abertos depois do 5º minuto de jogo.'

/** As regras de um modo por histórico (null nos outros); no CS2, só a FACEIT. */
export function historyHint(mode: PalpiteMode): string | null {
  if (!isHistoryMode(mode)) return null
  return mode === 'cs2'
    ? `${HISTORY_RULES} No CS2, só valem partidas jogadas na FACEIT.`
    : HISTORY_RULES
}

const GAME_LABEL: Record<AutoMode, string> = { lol: 'LoL', tft: 'TFT', dota: 'Dota 2', cs2: 'CS2' }

/** O jogo de um modo automático, como aparece na tela. */
export const autoGameLabel = (mode: AutoMode): string => GAME_LABEL[mode]

/** O campo da lista da call com quem tem o modo (lol_sharers, tft_sharers...). */
type SharersMeta = Partial<Record<`${AutoMode}_sharers`, readonly string[]>>

/**
 * Os modos automáticos da live: cada um só aparece na live de quem tem a
 * conta do jogo vinculada, com o modo ligado. A lista da call traz essas
 * pessoas (lol_sharers, tft_sharers, dota_sharers e cs2_sharers; vazias com o modo
 * desligado, e o servidor antigo nem manda os mais novos).
 */
export function autoModes(meta: SharersMeta | undefined, sharerId: string): AutoMode[] {
  return AUTO_MODES.filter((m) => meta?.[`${m}_sharers`]?.includes(sharerId))
}

/**
 * Recolher o painel (Esc ou tocar fora): nunca com uma janela por cima; na
 * tela estreita (folha de baixo), sempre; do md em diante, só o Esc com o
 * foco no painel (não rouba o Esc do chat).
 */
export function shouldHidePanel(o: {
  modalOpen: boolean
  narrow: boolean
  escape: boolean
  focused: boolean
}): boolean {
  if (o.modalOpen) return false
  return o.narrow || (o.escape && o.focused)
}

/** Encerrados que o servidor ainda lista (o mesmo RecentWindow do backend). */
export const RECENT_MS = 5 * 60_000

/**
 * A lista nova da call vale (o servidor só lista os ativos e os encerrados há
 * menos de 5 min): o resto sai da memória. Fica só o ativo criado há pouco
 * que chegou pelo WS enquanto a lista era lida.
 */
export function reconcileList(local: Palpite[], fresh: Palpite[], now: number): Palpite[] {
  const listed = new Set(fresh.map((p) => p.id))
  const arrived = local.filter(
    (p) => !listed.has(p.id) && isActive(p) && now - Date.parse(p.created_at) < RECENT_MS
  )
  return [...fresh, ...arrived]
}

const BLOCKED: Record<string, string> = {
  email: 'Confirme seu e-mail para palpitar.',
  guest: 'Contas de convidado só olham os palpites.',
  bot: 'Bots não palpitam.'
}

export function blockedMessage(b: PalpiteBlocked): string {
  return BLOCKED[b] ?? ''
}

const ERRORS: Record<string, string> = {
  not_found: 'Esse palpite não existe mais.',
  not_participant: 'Só quem está na call pode palpitar.',
  not_eligible: 'Sua conta ainda não pode palpitar.',
  forbidden: 'Só quem abriu o palpite ou quem transmite pode fazer isso.',
  invalid: 'Confira a pergunta, as opções e o prazo.',
  no_live: 'Essa live não está mais no ar.',
  already_active: 'Já tem um palpite aberto nessa live.',
  closed: 'Os palpites já fecharam.',
  wrong_side: 'Você já palpitou na outra opção.',
  stake_limit: 'O mínimo é 5 pontos por palpite.',
  insufficient_points: 'Você não tem pontos suficientes.',
  auto_unavailable: 'O resultado automático não está disponível para essa live.',
  game_too_old: 'A partida já está adiantada. Abra o próximo palpite no começo do jogo.',
  cancel_wait: 'Espere um pouco para pedir o cancelamento de novo.'
}

export const POINTS_NOTE =
  'Pontos não valem dinheiro: não podem ser sacados nem vendidos.'

/** Texto do erro do servidor (pelo `code`); sem código conhecido, o genérico. */
export function errorMessage(code?: string): string {
  return (code && ERRORS[code]) || 'Não deu para fazer isso agora. Tente de novo em instantes.'
}
