// Aviso dos canais 18+ (sem React). Quem fecha o canal é o servidor (ADR 0111);
// aqui só se decide o que mostrar no lugar dele.
import type { AgeGateState } from '../api/ageGate'

export const AGE_BADGE = '18+'
export const AGE_BADGE_TITLE = 'Canal para maiores de 18 anos'

/** Código do erro do servidor quando falta confirmar a idade. */
export const AGE_RESTRICTED_CODE = 'age_restricted'

/** Evento do servidor quando a minha situação muda (outro aparelho, data de nascimento). */
export const AGE_GATE_EVENT = 'age_gate:update'

/** open: mostra o canal; loading: ainda não sei; o resto é o aviso que cobre o canal. */
export type GateView = 'open' | 'loading' | 'ask' | 'underage' | 'waiting'

export function gateView(restricted: boolean, state: AgeGateState | null, failed = false): GateView {
  if (!restricted || state?.status === 'confirmed') return 'open'
  if (!state) return failed ? 'ask' : 'loading'
  return state.status === 'none' ? 'ask' : state.status
}

export const isAgeRestrictedError = (err: unknown): boolean =>
  (err as { code?: unknown } | null)?.code === AGE_RESTRICTED_CODE

/** "20/01/2027", para dizer quando dá para confirmar. */
export function gateDate(iso: string | null | undefined): string {
  const date = new Date(iso ?? '')
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('pt-BR').format(date)
}

/** O texto de cada situação, igual no aviso do canal e em Configurações. */
export function gateReason(state: AgeGateState | null): string {
  if (state?.status === 'underage') {
    return 'Pela data de nascimento da sua conta, você tem menos de 18 anos.'
  }
  const date = gateDate(state?.available_at)
  return `Você mudou sua data de nascimento há pouco tempo. Dá para confirmar ${date ? `a partir de ${date}` : 'depois de 30 dias'}.`
}

interface GateChannel {
  id: string
  server_id: string
  type?: string
  age_restricted?: boolean
}

/** Para onde vai o "Voltar": o primeiro canal de texto comum do servidor, ou a Home. */
export function leaveRoute(serverId: string, channels: GateChannel[]): string {
  const open = channels.find(
    (c) => c.server_id === serverId && (c.type ?? 'text') === 'text' && !c.age_restricted
  )
  return open ? `/servers/${serverId}/channels/${open.id}` : '/friends'
}
