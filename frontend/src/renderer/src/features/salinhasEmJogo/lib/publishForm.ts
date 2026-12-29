import { errorText } from './errorText'
import type { MatchAudience, MatchKind, PublishInput } from '../api/salinhas'

/** O formulário de publicar como a tela edita (data e hora locais separadas). */
export interface PublishDraft {
  kind: MatchKind
  audience: MatchAudience
  serverId: string
  channelId: string
  game: string
  note: string
  /** AAAA-MM-DD, no fuso do aparelho. */
  date: string
  /** HH:MM. */
  time: string
  teamSize: number
  /** Vagas: lugares já ocupados por gente da call, além de quem publica. */
  filled: number
  /** O canal de texto em que o Salinha Bot chama o time (com @all). */
  postChannelId: string
}

/** Limites (backend: salinhasemjogo.model.go). */
export const SIZE_LIMITS: Record<MatchKind, { min: number; max: number }> = {
  vagas: { min: 2, max: 10 },
  duelo: { min: 1, max: 5 }
}
export const MAX_GAME = 64
export const MAX_NOTE = 200
const MIN_LEAD_MS = 5 * 60 * 1000
const MAX_LEAD_MS = 7 * 24 * 60 * 60 * 1000

const pad = (n: number): string => String(n).padStart(2, '0')

/** Hoje, na próxima hora cheia depois de 1 h; vagas de 5 com quem publica. */
export function defaultDraft(now: Date, serverId: string): PublishDraft {
  const at = new Date(now)
  at.setHours(at.getHours() + 2, 0, 0, 0)
  return {
    kind: 'vagas',
    audience: 'network',
    serverId,
    channelId: '',
    game: '',
    note: '',
    date: `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`,
    time: `${pad(at.getHours())}:00`,
    teamSize: 5,
    filled: 0,
    postChannelId: ''
  }
}

export function clampSize(kind: MatchKind, n: number): number {
  const { min, max } = SIZE_LIMITS[kind]
  return Math.min(max, Math.max(min, n))
}

/** Os "já temos" deixam pelo menos uma vaga livre (quem publica conta como um). */
export function maxFilled(draft: PublishDraft): number {
  return draft.kind === 'vagas' ? Math.max(0, draft.teamSize - 2) : 0
}

/** Troca o tipo e acerta tamanho e "já temos" para caber nos limites. */
export function withKind(draft: PublishDraft, kind: MatchKind): PublishDraft {
  const audience: MatchAudience = kind === 'duelo' ? 'network' : draft.audience
  const next = { ...draft, kind, audience, teamSize: clampSize(kind, draft.teamSize) }
  return { ...next, filled: Math.min(next.filled, maxFilled(next)) }
}

export function withAudience(draft: PublishDraft, audience: MatchAudience): PublishDraft {
  const next = { ...draft, audience }
  return audience === 'server' ? withKind(next, 'vagas') : next
}

export function withSize(draft: PublishDraft, teamSize: number): PublishDraft {
  const next = { ...draft, teamSize: clampSize(draft.kind, teamSize) }
  return { ...next, filled: Math.min(next.filled, maxFilled(next)) }
}

export function startsAt(draft: PublishDraft): Date {
  return new Date(`${draft.date}T${draft.time}:00`)
}

/** O primeiro problema do formulário, ou null. */
export function draftError(draft: PublishDraft, now: Date): string | null {
  if (!draft.serverId) return 'Escolha o servidor.'
  if (!draft.channelId) return 'Escolha a call da partida.'
  if (!draft.postChannelId) return 'Escolha o canal para avisar o time.'
  const game = draft.game.trim()
  if (!game || game.length > MAX_GAME) return 'Diga o jogo (até 64 caracteres).'
  if (draft.note.length > MAX_NOTE) return 'O recado pode ter até 200 caracteres.'
  const at = startsAt(draft).getTime()
  if (Number.isNaN(at) || at < now.getTime() + MIN_LEAD_MS || at > now.getTime() + MAX_LEAD_MS) {
    return 'Escolha um horário entre daqui a 5 minutos e daqui a 7 dias.'
  }
  return null
}

export function toInput(draft: PublishDraft): PublishInput {
  return {
    kind: draft.kind,
    audience: draft.audience,
    server_id: draft.serverId,
    channel_id: draft.channelId,
    game: draft.game.trim(),
    note: draft.note.trim(),
    starts_at: startsAt(draft).toISOString(),
    team_size: draft.teamSize,
    filled: draft.kind === 'vagas' ? draft.filled : 0,
    post_channel_id: draft.postChannelId
  }
}

export interface SendResult<T> {
  match: T | null
  error: string | null
}

/** Confere o rascunho e publica; o erro volta como texto para o formulário. */
export async function sendDraft<T>(
  draft: PublishDraft,
  now: Date,
  publish: (input: PublishInput) => Promise<T>
): Promise<SendResult<T>> {
  const problem = draftError(draft, now)
  if (problem) return { match: null, error: problem }
  try {
    return { match: await publish(toInput(draft)), error: null }
  } catch (err) {
    return { match: null, error: errorText(err, 'Não deu para publicar.') }
  }
}

interface NamedChannel {
  id: string
  name: string
  type: string
  is_system?: boolean
}

/** O canal de texto padrão para chamar o time: o "geral", se houver, senão o primeiro comum. */
export function defaultPostChannel(channels: NamedChannel[]): string {
  const text = channels.filter((c) => c.type === 'text' && !c.is_system)
  return (text.find((c) => c.name === 'geral') ?? text[0])?.id ?? ''
}

/** Os canais do servidor chegaram: mantém a escolha se ela existe, senão a call e o canal padrão. */
export function withChannels(draft: PublishDraft, channels: NamedChannel[]): PublishDraft {
  const voice = channels.filter((c) => c.type === 'voice')
  return {
    ...draft,
    channelId: voice.some((c) => c.id === draft.channelId) ? draft.channelId : (voice[0]?.id ?? ''),
    postChannelId: channels.some((c) => c.id === draft.postChannelId)
      ? draft.postChannelId
      : defaultPostChannel(channels)
  }
}
