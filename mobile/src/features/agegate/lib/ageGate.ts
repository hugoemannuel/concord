// Adaptado do desktop (frontend/src/renderer/src/features/agegate/lib/ageGate.ts).
// Quem fecha o canal 18+ é o servidor (ADR 0111); aqui só se decide o que mostrar no lugar dele.
import type { AgeGateState } from '../api/ageGate'

export const AGE_BADGE = '18+'

/** open: mostra o canal; loading: ainda não sei; o resto é o aviso que cobre o canal. */
export type GateView = 'open' | 'loading' | 'ask' | 'underage' | 'waiting'

export function gateView(restricted: boolean, state: AgeGateState | null, failed = false): GateView {
  if (!restricted || state?.status === 'confirmed') return 'open'
  if (!state) return failed ? 'ask' : 'loading'
  return state.status === 'none' ? 'ask' : state.status
}

/** "20/01/2027", para dizer quando dá para confirmar (sem Intl: o Hermes não traz tudo). */
export function gateDate(iso: string | null | undefined): string {
  const date = new Date(iso ?? '')
  if (Number.isNaN(date.getTime())) return ''
  const two = (n: number): string => String(n).padStart(2, '0')
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`
}

/** O texto de cada situação, igual no aviso do canal e em Configurações. */
export function gateReason(state: AgeGateState | null): string {
  if (state?.status === 'underage') return 'Pela data de nascimento da sua conta, você tem menos de 18 anos.'
  const date = gateDate(state?.available_at)
  return `Você mudou sua data de nascimento há pouco tempo. Dá para confirmar ${date ? `a partir de ${date}` : 'depois de 30 dias'}.`
}
