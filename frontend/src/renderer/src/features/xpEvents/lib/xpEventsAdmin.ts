import { ApiError } from '../../../shared/api/client'
import { fromLocalInput, toLocalInput } from '../../events/lib/eventTime'
import { multiplierLabel, xpEventName, type XpEvent, type XpEventKind } from './xpEvents'

export type RandomXpEventKind = Exclude<XpEventKind, 'feriado'>
export type AdminXpEventStatus = 'active' | 'scheduled' | 'ended' | 'cancelled'

export interface AdminXpEvent extends XpEvent {
  manual: boolean
  cancelled_at?: string
  status: AdminXpEventStatus
}

export interface AdminXpOverview {
  active: AdminXpEvent | null
  upcoming: AdminXpEvent[]
  next_holiday: AdminXpEvent | null
  history: AdminXpEvent[]
}

export interface XpEventDraft {
  mode: 'now' | 'schedule'
  kind: RandomXpEventKind
  title: string
  percent: number
  startsAt: string
  minutes: number
}

export const RANDOM_XP_EVENT_KINDS: readonly RandomXpEventKind[] = [
  'happy_hour',
  'weekend',
  'madrugada',
  'maratona',
  'surpresa'
]

export const MANUAL_XP_PERCENTS = [200, 300, 400, 500] as const
export type ManualXpPercent = (typeof MANUAL_XP_PERCENTS)[number]
export const MAX_XP_TITLE_LENGTH = 80

const VALID_RANDOM_SET = new Set<string>(RANDOM_XP_EVENT_KINDS)
const VALID_KINDS = new Set<string>([...RANDOM_XP_EVENT_KINDS, 'feriado'])
const VALID_STATUSES = new Set<string>(['active', 'scheduled', 'ended', 'cancelled'])
const VALID_MANUAL_PERCENTS = new Set<number>(MANUAL_XP_PERCENTS)
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/

export const BASE_DURATION_PRESETS = [30, 60, 120, 180, 240, 720, 1440] as const
export const MANUAL_DURATION_PRESETS = [...BASE_DURATION_PRESETS, 2880, 4320, 10080] as const
export const WEEKEND_DRAWN_MAX_MINUTES = 2880
export const DEFAULT_MAX_MINUTES = 1440
export const MANUAL_MAX_MINUTES = 10080

export function isRandomKind(kind: string): kind is RandomXpEventKind {
  return VALID_RANDOM_SET.has(kind)
}

export function kindOptions(): { kind: RandomXpEventKind; label: string }[] {
  return RANDOM_XP_EVENT_KINDS.map((kind) => ({
    kind,
    label: xpEventName({ id: 0, kind, percent: 200, starts_at: '', ends_at: '' })
  }))
}

export function percentOptions(): { percent: ManualXpPercent; label: string }[] {
  return MANUAL_XP_PERCENTS.map((percent) => ({
    percent,
    label: multiplierLabel(percent)
  }))
}

export function maxDurationMinutes(kind: RandomXpEventKind, manual: boolean): number {
  if (manual) return MANUAL_MAX_MINUTES
  return kind === 'weekend' ? WEEKEND_DRAWN_MAX_MINUTES : DEFAULT_MAX_MINUTES
}

export function durationPresets(kind: RandomXpEventKind, manual: boolean): number[] {
  if (manual) return [...MANUAL_DURATION_PRESETS]
  return kind === 'weekend'
    ? [...BASE_DURATION_PRESETS, WEEKEND_DRAWN_MAX_MINUTES]
    : [...BASE_DURATION_PRESETS]
}

export function eventDurationMinutes(ev: Pick<XpEvent, 'starts_at' | 'ends_at'>): number {
  const diffMs = Date.parse(ev.ends_at) - Date.parse(ev.starts_at)
  return Math.max(1, Math.round(diffMs / 60_000))
}

export function defaultDraft(nowMs = Date.now()): XpEventDraft {
  const nextHour = new Date(nowMs)
  nextHour.setMinutes(0, 0, 0)
  nextHour.setHours(nextHour.getHours() + 1)
  return {
    mode: 'now',
    kind: 'happy_hour',
    title: '',
    percent: 200,
    startsAt: toLocalInput(nextHour.toISOString()),
    minutes: 120
  }
}

export function draftFromEvent(ev: AdminXpEvent): XpEventDraft {
  return {
    mode: 'schedule',
    kind: isRandomKind(ev.kind) ? ev.kind : 'happy_hour',
    title: ev.title ?? '',
    percent: ev.percent,
    startsAt: toLocalInput(ev.starts_at),
    minutes: eventDurationMinutes(ev)
  }
}

function validateManualFields(draft: XpEventDraft, editingManual: boolean): string | null {
  const title = draft.title.trim()
  if ([...title].length > MAX_XP_TITLE_LENGTH) {
    return 'O título pode ter no máximo 80 caracteres.'
  }
  if (CONTROL_CHARS_RE.test(title)) {
    return 'O título não pode conter quebras de linha.'
  }
  if (!editingManual && (title !== '' || draft.percent !== 200)) {
    return 'Eventos sorteados mantêm nome padrão e multiplicador 2x.'
  }
  if (editingManual && !VALID_MANUAL_PERCENTS.has(draft.percent)) {
    return 'Escolha um multiplicador válido.'
  }
  return null
}

export function validateDraft(
  draft: XpEventDraft,
  editingManual: boolean,
  nowMs = Date.now()
): string | null {
  if (!isRandomKind(draft.kind)) return 'Escolha um tipo válido de evento.'
  const manualErr = validateManualFields(draft, editingManual)
  if (manualErr) return manualErr
  const max = maxDurationMinutes(draft.kind, editingManual)
  if (!Number.isInteger(draft.minutes) || draft.minutes < 1 || draft.minutes > max) {
    return `A duração deve ficar entre 1 min e ${formatMinutes(max)}.`
  }
  if (draft.mode === 'schedule') {
    const iso = fromLocalInput(draft.startsAt)
    if (!iso) return 'Informe uma data e hora válidas.'
    if (Date.parse(iso) <= nowMs) return 'Escolha uma data e hora no futuro.'
  }
  return null
}

export function cleanDraftTitle(raw: string): string | undefined {
  const trimmed = raw.trim()
  return trimmed ? trimmed : undefined
}

export function eventSignature(ev: XpEvent | null): string {
  return ev ? `${ev.kind}@${ev.percent}@${ev.starts_at}@${ev.ends_at}@${ev.title ?? ''}` : ''
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes))
  const days = Math.floor(safe / 1440)
  const hours = Math.floor((safe % 1440) / 60)
  const mins = safe % 60
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`
  if (hours > 0) return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`
  return `${mins} min`
}

export function formatDuration(startIso: string, endIso: string): string {
  return formatMinutes(eventDurationMinutes({ starts_at: startIso, ends_at: endIso }))
}

export function eventOriginLabel(ev: Pick<AdminXpEvent, 'kind' | 'manual'>): string {
  if (ev.kind === 'feriado') return 'Feriado (3x)'
  return ev.manual ? 'Manual' : 'Sorteado'
}

export function historyStatusLabel(ev: Pick<AdminXpEvent, 'status'>): string {
  return ev.status === 'cancelled' ? 'Cancelado' : 'Encerrado'
}

function parseAdminXpEvent(raw: unknown): AdminXpEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<AdminXpEvent>
  if (typeof r.id !== 'number' || typeof r.percent !== 'number') return null
  if (r.title !== undefined && typeof r.title !== 'string') return null
  if (!r.kind || !VALID_KINDS.has(r.kind)) return null
  if (!r.starts_at || !r.ends_at) return null
  if (typeof r.manual !== 'boolean' || !r.status || !VALID_STATUSES.has(r.status)) return null
  return r as AdminXpEvent
}

function parseList(raw: unknown): AdminXpEvent[] {
  if (!Array.isArray(raw)) return []
  return raw.map(parseAdminXpEvent).filter((e): e is AdminXpEvent => e !== null)
}

export function parseAdminXpOverview(raw: unknown): AdminXpOverview {
  const view = (raw && typeof raw === 'object' ? raw : {}) as Partial<AdminXpOverview>
  return {
    active: parseAdminXpEvent(view.active),
    upcoming: parseList(view.upcoming),
    next_holiday: parseAdminXpEvent(view.next_holiday),
    history: parseList(view.history)
  }
}

export function adminXpErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 409) {
    return 'A data escolhida coincide com um feriado ou outro evento.'
  }
  return 'Não foi possível salvar o evento.'
}
