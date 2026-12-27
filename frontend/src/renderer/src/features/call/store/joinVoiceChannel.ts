// Entrar num canal de voz (o clique da lista, a call de um amigo, a transmissão).
import { canJoinChannel } from '../api/calls'
import { CallLockedError } from '../lib/callTypes'
import { joinRefusal } from '../lib/joinRefusal'
import { playSound } from '../lib/sounds'
import type { CallState } from './callStore'

export interface JoinVoiceDeps {
  get: () => CallState
  set: (update: Partial<CallState>) => void
  /** Bate na porta da sala trancada. */
  knock: (callId: string) => void
}

/** Conectado ou tentando entrar em outro lugar que não este canal. */
const elsewhere = (s: CallState, channelId: string): boolean =>
  s.status === 'idle' || s.channelId !== channelId

/**
 * Sala trancada: bate na porta. Menos quem acabou de ser aceito: a sala continua
 * trancada para os outros, e o servidor guardou um passe para esta pessoa.
 */
const mustKnock = (s: CallState, channelId: string): boolean =>
  Boolean(s.serverCalls[channelId]?.call?.locked) && s.admittedChannelId !== channelId

/**
 * Sai da call atual, mas só depois de o servidor dizer que a nova me aceita: um
 * canal cheio ou 18+ deixaria a pessoa sem nenhuma.
 */
async function leaveCurrent({ get }: JoinVoiceDeps, channelId: string): Promise<void> {
  if (get().type !== 'channel') throw new Error('Você já está em uma chamada.')
  const refusal = await canJoinChannel(channelId).then(() => null, joinRefusal)
  if (refusal) throw new Error(refusal)
  if (get().status !== 'idle') get().endCall()
}

export function createJoinVoiceChannel(deps: JoinVoiceDeps): (channelId: string) => Promise<void> {
  const { get, set } = deps
  return async (channelId) => {
    const s = get()
    // Já conectado: não desconecta (estilo Discord), a UI só exibe a view.
    if (!elsewhere(s, channelId)) return
    if (mustKnock(s, channelId)) return s.requestJoin(channelId)
    if (s.status !== 'idle') await leaveCurrent(deps, channelId)
    try {
      await get().startChannelCall(channelId)
    } catch (err) {
      if (!(err instanceof CallLockedError)) throw err
      if (!err.callId) return
      set({ knock: { channelId, callId: err.callId, status: 'pending' } })
      playSound('knock')
      deps.knock(err.callId)
    }
  }
}
