import { colors } from '../../../shared/theme/tokens'

export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline'

/** O que a pessoa escolhe para si (como no Discord); "offline" é o que os outros veem de quem está invisível. */
export type ChosenStatus = 'online' | 'idle' | 'dnd' | 'invisible'

export const CHOSEN_STATUSES: ChosenStatus[] = ['online', 'idle', 'dnd', 'invisible']

const KNOWN: PresenceStatus[] = ['online', 'idle', 'dnd', 'offline']

/**
 * Status de um evento/resposta de presença. Backend antigo mandava só `online` (true/false); quem
 * está invisível aparece como offline para os outros.
 */
export function presenceStatusOf(status: unknown, online: unknown): PresenceStatus {
  if (typeof status === 'string' && (KNOWN as string[]).includes(status)) return status as PresenceStatus
  if (status === 'invisible') return 'offline'
  return status === true || (typeof status !== 'string' && online === true) ? 'online' : 'offline'
}

export function isChosenStatus(value: unknown): value is ChosenStatus {
  return typeof value === 'string' && (CHOSEN_STATUSES as string[]).includes(value)
}

/** A minha bolinha: invisível fica cinza; sem status conhecido estou online (o app está aberto). */
export function presenceOfMe(status: ChosenStatus | undefined): PresenceStatus {
  if (status === 'invisible') return 'offline'
  return status ?? 'online'
}

export const STATUS_LABEL: Record<PresenceStatus, string> = {
  online: 'Online',
  idle: 'Ausente',
  dnd: 'Não perturbe',
  offline: 'Offline'
}

/** Rótulo e explicação de cada escolha (os do desktop; no celular o "não perturbe" corta o push). */
export const CHOSEN_STATUS_META: Record<ChosenStatus, { label: string; description?: string }> = {
  online: { label: 'Online' },
  idle: { label: 'Ausente' },
  dnd: { label: 'Não perturbe', description: 'Você não receberá notificações' },
  invisible: { label: 'Invisível', description: 'Você aparecerá offline, mas terá acesso total à Salinha' }
}

export const STATUS_COLOR: Record<PresenceStatus, string> = {
  online: colors.green,
  idle: colors.yellow,
  dnd: colors.red,
  offline: colors.interactiveMuted
}
