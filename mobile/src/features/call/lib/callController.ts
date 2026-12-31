import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { useCallEntryStore } from '../store/callEntryStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { isInCall, useCallSessionStore, type CallSession } from '../store/callSessionStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { useKnockStore } from '../store/knockStore'
import { useParticipantsStore, voiceOf } from '../store/participantsStore'
import { usePublishStore } from '../store/publishStore'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { useSpeakingStore } from '../store/speakingStore'
import { callErrorMessage, groupCallErrorMessage, refusalMessage } from './callErrors'
import type { MediaConnection } from './callMedia'
import { resyncCall } from './callResync'
import { createCallTeardown } from './callTeardown'
import type { CallKind, CallPhase } from './callTypes'
import { createCameraControl } from './cameraControl'
import type { ControllerDeps } from './controllerDeps'
import { isLockedError } from './knockFlow'
import { mergeMediaPeers } from './mediaPeers'
import { playOwnSound } from './personSounds'
import type { PublishAllowed } from './publishPermissions'
import { createScreenShareControl } from './screenShareControl'
import { effectiveAudio } from './voiceState'
import { bindVolumes } from './volumeSync'

export type { ControllerDeps }

export interface ChannelTarget {
  id: string
  name: string
  serverId: string
}

export interface DmTarget {
  id: string
  name: string
}

/** Como a chamada começa. Sem `callId`, ele chega depois, com a resposta do servidor. */
type EntryInfo = Omit<Partial<CallSession>, 'callId'> & { kind: CallKind; phase: CallPhase; name: string; callId?: string }

/** Ainda é a mesma chamada? Sair ou trocar no meio invalida as respostas que faltavam chegar. */
type Still = () => boolean

const session = () => useCallSessionStore.getState()
const notice = (message: string): void => useCallNoticeStore.getState().show(message)

/**
 * Orquestra a chamada: API, sala de eventos, mídia e stores. Fábrica com dependências injetadas para testar
 * com mídia e API falsas (ADR 0023); `callRuntime.ts` monta a instância real.
 */
export function createCallController(deps: ControllerDeps) {
  /** Chamada cuja mídia já foi (ou está sendo) conectada: evita conectar duas vezes. */
  let mediaCallId: string | null = null
  /** Cada chamada tem a sua vez: muda ao começar e ao acabar. */
  let turn = 0
  const teardown = createCallTeardown({
    ...deps,
    onIdle: () => {
      turn++
      mediaCallId = null
      screen.forget()
    }
  })
  const camera = createCameraControl(deps)
  const screen = createScreenShareControl(deps)

  deps.media.onSpeakers((ids) => useSpeakingStore.getState().set(ids))
  deps.media.onConnection((state) => onMediaConnection(state))
  deps.media.onPeers((peers) => onPeers(peers))
  deps.media.onPermissions((allowed) => onPermissions(allowed))
  deps.media.onQuality((id, quality) => useConnectionQualityStore.getState().set(id, quality))
  const unbindVolumes = bindVolumes(deps.media)

  /** A sala de mídia manda quem está nela: o Maestro entra e sai da lista por aqui. */
  function onPeers(peers: Record<string, string>): void {
    if (session().phase === 'idle') return
    const store = useParticipantsStore.getState()
    const merged = mergeMediaPeers(store.people, peers, deps.meId?.() ?? null)
    if (merged !== store.people) store.replace(merged, store.voice)
  }

  /** O cargo ou um moderador mudou o que eu posso publicar: perder o direito de transmitir desliga a tela e a câmera. */
  function onPermissions(allowed: PublishAllowed): void {
    const { canSpeak } = usePublishStore.getState()
    if (session().phase === 'idle') return
    usePublishStore.getState().set(allowed)
    if (canSpeak !== allowed.microphone && session().phase === 'active') void applyAudio()
    if (!allowed.stream) void Promise.all([screen.stop(), camera.stop()])
  }

  function onMediaConnection(state: MediaConnection): void {
    const { phase } = session()
    if (state === 'reconnecting' && phase === 'active') session().setPhase('reconnecting')
    else if (state === 'connected' && phase === 'reconnecting') {
      session().setPhase('active')
      screen.followMedia()
    }
    else if (state === 'replaced' && isInCall({ phase })) {
      // A conta continua na chamada pelo outro aparelho: sair sem call:leave, senão o servidor tira os dois.
      notice('Você entrou nesta chamada em outro aparelho.')
      exit(false)
    } else if (state === 'removed') {
      notice('Um moderador desconectou você da chamada.')
      exit(false)
    } else if (state === 'disconnected' && (phase === 'active' || phase === 'reconnecting')) {
      // Só com a mídia no ar: conectando, isto é a sala da chamada anterior terminando de fechar.
      notice('A conexão com a chamada caiu.')
      exit()
    }
  }

  const sameCall = (): Still => {
    const mine = turn
    return () => mine === turn
  }

  async function applyAudio(): Promise<void> {
    const s = session()
    if (!s.callId || mediaCallId !== s.callId) return
    const local = deps.controls()
    const server = voiceOf(useParticipantsStore.getState().voice, deps.meId?.() ?? '')
    const { canSpeak } = usePublishStore.getState()
    const { micOn, listening } = effectiveAudio(local, server, !s.micDenied && canSpeak)
    deps.media.setListening(listening)
    useSpeakingStore.getState().setListening(listening)
    await deps.media.setMicEnabled(micOn).catch(() => {})
    deps.ws.send('call:voice', { call_id: s.callId, muted: local.muted || !canSpeak, deafened: local.deafened })
  }

  async function connectMedia(callId: string, still: Still): Promise<void> {
    if (mediaCallId === callId) return
    mediaCallId = callId
    const { token } = await deps.api.getCallToken(callId)
    // A chamada anterior pode ainda estar desligando: conectar antes deixaria o fim dela derrubar esta.
    await teardown.settled()
    if (!still()) return
    await deps.media.connect(deps.liveKitUrl, token)
    if (!still()) return void (session().phase === 'idle' && (await deps.media.disconnect()))
    if (session().micDenied) notice('Sem permissão do microfone. Você entrou mudo.')
    session().setPhase('active')
    playOwnSound('entrance', session().kind)
    await applyAudio()
  }

  /** `notify: false` quando o servidor já me tirou da chamada (movido por um moderador, por exemplo). */
  function exit(notify = true): void {
    const { phase, callId, reset } = session()
    if (phase === 'idle') return
    if (callId && notify) deps.ws.send('call:leave', { call_id: callId })
    // O resto (mídia, sala de eventos e estados) é do callTeardown, que ouve a sessão.
    reset()
  }

  /** Sai da chamada (ou desiste da que ainda estava começando) e espera a mídia desligar. */
  async function leave(notify = true): Promise<void> {
    useCallEntryStore.getState().cancel()
    exit(notify)
    await teardown.settled()
  }

  /** Monta a lista de quem já está na chamada (e quem está mudo); erro de rede não impede de entrar. */
  function loadRoster(): Promise<void> {
    return resyncCall({ getState: deps.api.getCallState, meId: deps.meId?.() ?? null, onEnded: () => exit(false) }).catch(() => {})
  }

  /**
   * Começa uma chamada: sai da anterior (`leaveCurrent` devolve false se é para ficar nela) e pede o microfone antes de
   * qualquer fase, porque o serviço em primeiro plano (tipo microfone) sobe com a fase, e subir sem a permissão faz o
   * Android 14 derrubar o app. null: não começou (recusada, desisti ou pedi outra no meio).
   */
  async function enter(info: EntryInfo, leaveCurrent: () => Promise<boolean>): Promise<Still | null> {
    const entry = useCallEntryStore.getState()
    const id = entry.start(info.name)
    try {
      if (!(await leaveCurrent())) return null
      const micDenied = !(await deps.ensureMicPermission())
      if (!entry.isCurrent(id)) return null
      turn++
      // O aviso da chamada anterior ("não foi possível entrar") não vale para esta.
      useCallNoticeStore.getState().dismiss()
      session().begin({ callId: '', ...info, micDenied })
      return sameCall()
    } finally {
      entry.done(id)
    }
  }

  /** Sai da chamada atual, se houver, sem pergunta nenhuma. */
  const leaveNow = (notify: boolean) => async (): Promise<boolean> => {
    exit(notify)
    return true
  }

  /**
   * Já em outra chamada: sai dela, mas só depois de o servidor dizer que a nova me aceita (canal cheio ou 18+
   * deixaria a pessoa sem nenhuma). Devolve se dá para seguir.
   */
  async function leaveForChannel(channelId: string): Promise<boolean> {
    if (session().phase === 'idle') return true
    const refusal = await deps.api.canJoinChannel(channelId).then(() => null, refusalMessage)
    if (refusal) notice(refusal)
    else exit()
    return !refusal
  }

  async function joinChannel(channel: ChannelTarget): Promise<void> {
    const s = session()
    if (isInCall(s) && s.channelId === channel.id) return
    await enterChannel(channel, () => leaveForChannel(channel.id))
  }

  async function enterChannel(channel: ChannelTarget, leaveCurrent: () => Promise<boolean>): Promise<void> {
    const still = await enter({ kind: 'channel', phase: 'connecting', channelId: channel.id, serverId: channel.serverId, name: channel.name }, leaveCurrent)
    if (!still) return
    try {
      const call = await deps.api.startCall({ type: 'channel', channel_id: channel.id })
      await goInside(call.id, still)
    } catch (err) {
      if (!still()) return
      exit()
      // Sala trancada: no lugar do aviso seco, oferece "Pedir para entrar" (knockFlow).
      if (isLockedError(err)) useKnockStore.getState().offer({ channelId: channel.id, serverId: channel.serverId, name: channel.name })
      else notice(callErrorMessage(err))
    }
  }

  /** Desisti enquanto o servidor respondia: sem este aviso eu ficaria de fantasma na lista. Em outra chamada, ele já me tirou desta. */
  function giveUp(callId: string): void {
    if (session().phase === 'idle') deps.ws.send('call:leave', { call_id: callId })
  }

  /** O servidor me registrou na chamada: assina os eventos dela, busca quem está lá e conecta a mídia. */
  async function goInside(callId: string, still: Still): Promise<void> {
    if (!still()) return giveUp(callId)
    session().setCallId(callId)
    deps.ws.subscribe(`call:${callId}`)
    // Quem já está na chamada só chega por esta busca (os eventos call:joined são de quem entra depois de mim).
    await Promise.all([loadRoster(), connectMedia(callId, still)])
  }

  async function callDm(dm: DmTarget): Promise<void> {
    // O servidor me tira da call em que eu estava (estilo Discord): só desliga aqui. Se ele recusar a
    // ligação, não me tirou: aviso a saída da call antiga para não ficar de fantasma na lista dela.
    const previousCallId = session().phase !== 'idle' ? session().callId : ''
    const still = await enter({ kind: 'dm', phase: 'outgoing', conversationId: dm.id, name: dm.name }, leaveNow(false))
    if (!still) return
    try {
      const call = await deps.api.startCall({ type: 'dm', conversation_id: dm.id })
      if (!still()) return giveUp(call.id)
      session().setCallId(call.id)
      deps.ws.subscribe(`call:${call.id}`)
    } catch (err) {
      if (previousCallId) deps.ws.send('call:leave', { call_id: previousCallId })
      if (!still()) return
      notice(callErrorMessage(err))
      exit()
    }
  }

  /**
   * Chamada de grupo: sem `callId`, liga (ou entra, se alguém ligou antes); com ele, atende ou entra na que está em
   * andamento. Como no canal, entro já conectando, mesmo que ainda toque para os outros.
   */
  async function joinGroup(group: DmTarget, callId?: string): Promise<void> {
    const before = session()
    if (isInCall(before) && before.kind === 'group' && before.conversationId === group.id) return
    await enterRegistered({ kind: 'group', phase: 'connecting', conversationId: group.id, name: group.name }, () => enterGroup(group.id, callId), groupCallErrorMessage)
  }

  /**
   * O servidor me registra na chamada (`register` devolve o id dela) e só então a sessão ganha o id e a mídia conecta.
   */
  async function enterRegistered(info: EntryInfo, register: () => Promise<string>, explain: (err: unknown) => string): Promise<void> {
    // O servidor me tira da call antiga ao entrar; se ele recusar, a saída vai por aqui (como no callDm).
    const previousCallId = session().phase !== 'idle' ? session().callId : ''
    const still = await enter(info, leaveNow(false))
    if (!still) return
    try {
      await goInside(await register(), still)
    } catch (err) {
      if (previousCallId) deps.ws.send('call:leave', { call_id: previousCallId })
      if (!still()) return
      notice(explain(err))
      exit()
    }
  }

  async function enterGroup(conversationId: string, callId?: string): Promise<string> {
    if (!callId) return (await deps.api.startCall({ type: 'group', conversation_id: conversationId })).id
    await deps.api.acceptCall(callId)
    return callId
  }

  /** Alguém atendeu a DM que eu iniciei (fase `connecting` sem mídia ainda): conecta. */
  async function connectIfNeeded(): Promise<void> {
    const { phase, callId } = session()
    if (phase !== 'connecting' || !callId) return
    const still = sameCall()
    try {
      await connectMedia(callId, still)
    } catch (err) {
      if (!still()) return
      notice(callErrorMessage(err))
      exit()
    }
  }

  async function acceptIncoming(): Promise<void> {
    const incoming = useIncomingCallStore.getState().call
    if (!incoming) return
    useIncomingCallStore.getState().clear()
    if (incoming.group && incoming.conversationId) return joinGroup({ id: incoming.conversationId, name: incoming.group.name }, incoming.callId)
    // O aceite vai pelo WS, que entrega em ordem: sair antes deixa o servidor livre para o aceite e,
    // se o aceite falhar (a chamada acabou), não sobro de fantasma na call antiga.
    const still = await enter(
      { callId: incoming.callId, kind: 'dm', phase: 'connecting', conversationId: incoming.conversationId, name: friendName(incoming.initiator, friendNicknames()) },
      leaveNow(true)
    )
    if (!still) return
    useParticipantsStore.getState().upsert(incoming.initiator)
    deps.ws.send('call:accept', { call_id: incoming.callId })
    deps.ws.subscribe(`call:${incoming.callId}`)
    await connectIfNeeded()
  }

  function declineIncoming(): void {
    const incoming = useIncomingCallStore.getState().call
    if (!incoming) return
    deps.ws.send('call:decline', { call_id: incoming.callId })
    useIncomingCallStore.getState().clear()
  }

  /** Um moderador me moveu: o servidor já me pôs no canal novo, então só troco a mídia. */
  async function followMove(): Promise<void> {
    const { movedTo, serverId } = session()
    if (!movedTo || !serverId) return
    await enterChannel({ id: movedTo.channelId, name: movedTo.name, serverId }, leaveNow(false))
  }

  /** Para de ouvir os stores (só os testes criam mais de um). */
  function dispose(): void {
    teardown.dispose()
    screen.dispose()
    unbindVolumes()
  }

  return { joinChannel, callDm, joinGroup, connectIfNeeded, acceptIncoming, declineIncoming, leave, applyAudio, followMove, dispose, toggleScreenShare: screen.toggleScreenShare, watchScreen: screen.watchScreen, stopWatching: screen.stopWatching, keepMainScreen: screen.keepMainScreen, toggleCamera: camera.toggleCamera, flipCamera: camera.flipCamera }
}

export type CallController = ReturnType<typeof createCallController>
