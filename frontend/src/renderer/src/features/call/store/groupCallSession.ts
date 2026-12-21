import { playOwnJoinSound } from '../lib/profileSoundOwn'
import { groupCallError } from '../lib/groupCallError'
import { rejoinGroupCall } from '../lib/groupRejoin'
import { acceptCall } from '../api/calls'
import type { CallState } from './callStore'

// A chamada em que estou, quando é de um grupo: entrar e voltar depois de uma queda. Recebe do
// callStore só o que usa, para as regras do grupo não crescerem dentro dele.

export interface GroupSessionDeps {
  get: () => Pick<CallState, 'status' | 'type' | 'callId' | 'conversationId'>
  /** Troca de chamada: abre o microfone, registra com `open` e larga a anterior. */
  switchCall: (open: () => Promise<string | null>, failed: string) => Promise<string | null>
  enterCall: (call: Partial<CallState> & { callId: string }) => void
  connectMedia: (callId: string) => Promise<void>
  loadCallState: (callId: string, replace: boolean) => Promise<unknown>
  /** Assina os eventos da chamada (assinar de novo não duplica). */
  subscribe: (callId: string) => void
  /** Reenvia ao servidor o meu mudo e a minha transmissão. */
  sendMyState: (callId: string) => void
  /** Desliga a chamada aqui, sem avisar o servidor. */
  close: () => void
}

export interface GroupSession {
  /** `open` registra a entrada e devolve o id da chamada; true se fiquei nela. */
  enter: (
    conversationId: string,
    open: () => Promise<string | null>,
    failed: string
  ) => Promise<boolean>
  /** Atender ou entrar na chamada em andamento. */
  join: (conversationId: string, callId: string) => Promise<boolean>
  /** O WS voltou, ou o servidor me tirou pela queda: volta a se registrar. */
  resync: () => Promise<void>
}

export function createGroupSession(deps: GroupSessionDeps): GroupSession {
  const inCall = (callId: string): boolean => deps.get().callId === callId
  const enter: GroupSession['enter'] = async (conversationId, open, failed) => {
    const current = deps.get()
    if (current.status !== 'idle' && current.conversationId === conversationId) return false
    const callId = await deps.switchCall(open, failed)
    if (!callId) return false
    // Como no canal: entra ativo (mesmo ainda tocando para os outros) e a lista vem do servidor.
    deps.enterCall({
      status: 'active',
      callId,
      type: 'group',
      conversationId,
      participants: [],
      isInitiator: false,
      startedAt: Date.now()
    })
    void playOwnJoinSound(false)
    void deps.connectMedia(callId)
    await deps.loadCallState(callId, false)
    return inCall(callId)
  }

  return {
    enter,
    join: (conversationId, callId) => {
      const open = async (): Promise<string> => {
        await acceptCall(callId).catch((err) => Promise.reject(groupCallError(err)))
        return callId
      }
      return enter(conversationId, open, 'Não foi possível entrar na chamada.')
    },

    resync: async () => {
      const { status, type, callId } = deps.get()
      if (status !== 'active' || type !== 'group' || !callId) return
      const back = await rejoinGroupCall(callId)
      if (!inCall(callId) || back === 'unknown') return
      if (back === 'gone') return deps.close()
      // Só agora sou participante de novo: a assinatura da reconexão foi recusada.
      deps.subscribe(callId)
      await deps.loadCallState(callId, true)
      if (inCall(callId)) deps.sendMyState(callId)
    }
  }
}
