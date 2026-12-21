import { findActivity } from '../../../../../shared/activities'
import { showToast } from '../../../shared/store/toastStore'
import type { WsEvent } from '../../../shared/api/ws'
import {
  activityStarterName,
  type ActivityAction,
  type CallActivity,
  type RawCallActivity
} from '../lib/activityState'

// Os eventos call:activity* do servidor: o que mudam no estado (a ação do
// reducer) e os avisos que a pessoa vê.

type Payload = Record<string, unknown>

export interface ActivityEventDeps {
  shared: () => CallActivity | null
  /** Pedi para abrir uma atividade e espero o servidor. */
  pending: () => boolean
  dispatch: (action: ActivityAction) => void
  meId: () => string | null
  /** Os apelidos que valem na chamada atual (userId -> apelido). */
  nicknames: () => Record<string, string> | undefined
  /** Sala capturada do jogo, compartilhada sozinha: erro nela não vira aviso. */
  autoShare: { inFlight: () => boolean; settled: () => void }
}

/** Outra atividade ou outra pessoa abrindo (trocar o link não conta). */
function isNewActivity(before: CallActivity | null, after: CallActivity): boolean {
  return (
    !before ||
    before.activityId !== after.activityId ||
    before.startedBy.id !== after.startedBy.id
  )
}

/** O eco da minha sala capturada; só a primeira avisa (no Krunker ela muda a cada partida). */
function settleAutoShare(deps: ActivityEventDeps, before: CallActivity | null, after: CallActivity): void {
  if (!deps.autoShare.inFlight() || after.startedBy.id !== deps.meId()) return
  deps.autoShare.settled()
  if (!before?.url && after.url) showToast.info('Sala do jogo compartilhada com a chamada.')
}

function onStarted(payload: Payload, deps: ActivityEventDeps): void {
  const before = deps.shared()
  deps.dispatch({
    type: 'started',
    activity: payload as unknown as RawCallActivity,
    meId: deps.meId()
  })
  const after = deps.shared()
  if (!after) return
  settleAutoShare(deps, before, after)
  if (!isNewActivity(before, after) || after.startedBy.id === deps.meId()) return
  const name = findActivity(after.activityId)?.name ?? 'uma atividade'
  showToast.info(`${activityStarterName(after, deps.nicknames())} abriu ${name} na chamada.`)
}

function onStopped(payload: Payload, deps: ActivityEventDeps): void {
  deps.dispatch({
    type: 'stopped',
    callId: String(payload.call_id ?? ''),
    startedBy: typeof payload.started_by === 'string' ? payload.started_by : undefined
  })
}

function onPlayers(payload: Payload, deps: ActivityEventDeps): void {
  deps.dispatch({
    type: 'players',
    callId: String(payload.call_id ?? ''),
    activityId: String(payload.activity_id ?? ''),
    players: payload.players
  })
}

function onError(payload: Payload, deps: ActivityEventDeps): void {
  // A sala capturada é automática: se o servidor recusar (ex.: cooldown), a
  // próxima troca de sala tenta de novo, sem incomodar com aviso.
  if (deps.autoShare.inFlight() && !deps.pending()) {
    deps.autoShare.settled()
    return
  }
  deps.dispatch({ type: 'rejected' })
  const message = typeof payload.message === 'string' ? payload.message : ''
  showToast.error(message || 'Não foi possível abrir a atividade.')
}

const HANDLERS: Record<string, (payload: Payload, deps: ActivityEventDeps) => void> = {
  'call:activity': onStarted,
  'call:activity:stop': onStopped,
  'call:activity:players': onPlayers,
  'call:activity:error': onError
}

export function createActivityEvents(deps: ActivityEventDeps): (event: WsEvent) => void {
  return (event) => HANDLERS[event.type]?.((event.payload ?? {}) as Payload, deps)
}
