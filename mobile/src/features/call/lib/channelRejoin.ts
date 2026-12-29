import { ApiError } from '../../../shared/api/client'
import type { CallInfo, CallStateResponse, StartCallInput } from '../api/calls'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { announceMine } from './callAnnounce'
import type { ControllerDeps } from './controllerDeps'

interface Deps {
  getCallState: (callId: string) => Promise<CallStateResponse>
  startCall: (input: StartCallInput) => Promise<CallInfo>
  ws: ControllerDeps['ws']
}

type Probe = 'open' | 'gone' | 'unknown'

async function probeCall(callId: string, getCallState: Deps['getCallState']): Promise<Probe> {
  try {
    const { call } = await getCallState(callId)
    return call && call.status !== 'ended' ? 'open' : 'gone'
  } catch (err) {
    return err instanceof ApiError && err.status === 404 ? 'gone' : 'unknown'
  }
}

/** Ainda há outra pessoa na chamada que estou vendo? (o Maestro não conta) */
const hasCompany = (): boolean => useParticipantsStore.getState().people.some((p) => !p.is_bot)

/**
 * Canal de voz depois de uma queda do WebSocket: o servidor pode ter me tirado enquanto a voz seguia. Entra de novo
 * (não muda nada para quem ainda está nela) e conta como eu estou. true = estou registrado na mesma chamada.
 * Se ela acabou e não há mais ninguém, vai para a nova do mesmo canal; com gente ainda na sala, não separa ninguém.
 */
export async function rejoinChannelCall({ getCallState, startCall, ws }: Deps): Promise<boolean> {
  const { callId, channelId, name } = useCallSessionStore.getState()
  if (!callId || !channelId) return false
  const mine = (): boolean => useCallSessionStore.getState().callId === callId
  const goToNew = (): false => {
    useCallSessionStore.getState().setMovedTo({ channelId, name })
    return false
  }
  const probe = await probeCall(callId, getCallState)
  if (probe === 'unknown' || !mine()) return false
  if (probe === 'gone') return hasCompany() ? false : goToNew()
  try {
    const call = await startCall({ type: 'channel', channel_id: channelId })
    if (!mine()) return false
    if (call.id !== callId) return goToNew()
  } catch {
    return false // segue com a voz; a próxima reconexão tenta de novo
  }
  // Tirado pela queda, a assinatura feita ao reconectar foi recusada: assina de novo.
  ws.subscribe(`call:${callId}`)
  announceMine(ws.send)
  return true
}
