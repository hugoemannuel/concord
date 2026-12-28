import { showToast } from '../../../../shared/store/toastStore'
import { callController } from '../../../call/lib/callRuntime'
import { useCallSessionStore } from '../../../call/store/callSessionStore'
import { useScreenShareStore } from '../../../call/store/screenShareStore'
import type { LiveTarget } from './liveTarget'

/** Depois de entrar no canal, quanto esperar a tela da pessoa aparecer. */
const SCREEN_WAIT_MS = 15_000

/** Espera a tela da pessoa chegar na chamada `callId`; false = não chegou a tempo ou saí da chamada. */
function screenArrives(userId: string, callId: string | null): Promise<boolean> {
  const here = (): boolean => useScreenShareStore.getState().sharers.includes(userId)
  if (here()) return Promise.resolve(true)
  return new Promise((resolve) => {
    const finish = (arrived: boolean): void => {
      clearTimeout(timer)
      offScreens()
      offCall()
      resolve(arrived)
    }
    const timer = setTimeout(() => finish(false), SCREEN_WAIT_MS)
    const offScreens = useScreenShareStore.subscribe(() => here() && finish(true))
    const offCall = useCallSessionStore.subscribe((s) => s.callId !== callId && finish(false))
  })
}

export interface WatchRequest {
  userId: string
  target: LiveTarget
  /** O canal de voz da pessoa, para entrar nele antes de assistir. */
  channel: { name: string; serverId: string }
}

/** "Entrar na transmissão": entra no canal de voz da pessoa (se preciso), abre a chamada e assiste à tela dela. */
export async function watchLive({ userId, target, channel }: WatchRequest, openCall: () => void): Promise<void> {
  if (target.kind === 'join') {
    await callController.joinChannel({ id: target.channelId, ...channel })
    // Não entrou (cheio, trancado, sem permissão): a chamada já avisou.
    if (useCallSessionStore.getState().channelId !== target.channelId) return
  }
  openCall()
  const { callId } = useCallSessionStore.getState()
  if (await screenArrives(userId, callId)) return callController.watchScreen(userId)
  if (callId && useCallSessionStore.getState().callId === callId) showToast('A transmissão não está mais disponível.', 'error')
}
