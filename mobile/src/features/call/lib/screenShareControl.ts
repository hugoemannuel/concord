import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useDrawingStore } from '../store/drawingStore'
import { useParticipantsStore } from '../store/participantsStore'
import { usePublishStore } from '../store/publishStore'
import { mainScreen, useScreenShareStore } from '../store/screenShareStore'
import type { ControllerDeps } from './controllerDeps'
import { playLiveStart } from './personSounds'
import { createLiveHold } from './liveHold'
import { streamBlockReason } from './publishPermissions'
import { playSound } from './sounds/soundPlayer'

const session = () => useCallSessionStore.getState()
const share = () => useScreenShareStore.getState()
const notice = (message: string): void => useCallNoticeStore.getState().show(message)

type Deps = Pick<ControllerDeps, 'api' | 'media' | 'ws' | 'liveKitUrl' | 'meId'>

/** As transmissões de tela da chamada: a minha e as que estou assistindo. */
export function createScreenShareControl(deps: Deps) {
  /** Ligando ou desligando pelo botão: a mídia avisa no meio, e quem fecha a conta é o próprio botão. */
  let toggling = false
  /** Quem está transmitindo segundo a sala de mídia, eu inclusive. */
  let onMedia: string[] = []
  const hold = createLiveHold(refresh)
  deps.media.onScreens(onScreens)
  const stopAnnounced = useAnnouncedLivesStore.subscribe((now, before) => {
    if (now.live !== before.live) refresh()
  })

  const isMe = (id: string): boolean => id === deps.meId?.()

  /** Guarda se estou no ar e avisa o servidor (como no desktop): sem isso, quem clica em Assistir recebe erro. */
  function setLive(live: boolean): void {
    share().setSharing(live)
    const callId = session().callId
    if (callId) deps.ws.send('call:screen', { call_id: callId, active: live })
  }

  /**
   * A captura também acaba por fora do app (a barra do Android): o botão e o servidor seguem a mídia. Enquanto ela
   * reconecta, a tela sai e volta sozinha, e avisar esse vai e vem tiraria da transmissão quem assiste.
   */
  function followMedia(): void {
    const onAir = onMedia.some(isMe)
    if (toggling || session().phase !== 'active' || onAir === share().sharing) return
    setLive(onAir)
  }

  function onScreens(ids: string[]): void {
    // A sala ainda avisa enquanto fecha: nada disso é da chamada que acabou.
    if (session().phase === 'idle') return
    onMedia = ids
    refresh()
    followMedia()
  }

  /**
   * Refaz a lista de quem transmite. A que eu assisto e sumiu da sala, mas segue ao vivo na chamada, está trocando de
   * janela: fica à espera da nova (docs/adr/0150). As que acabaram saem, e a próxima da mesma pessoa não abre sozinha.
   */
  function refresh(): void {
    const { sharers: before, watching } = share()
    const announced = useAnnouncedLivesStore.getState().live
    const switching = hold.keep(watching.filter((id) => !onMedia.includes(id) && announced.includes(id)))
    const ids = [...onMedia, ...switching]
    for (const id of watching) if (!ids.includes(id)) deps.media.watchScreen(id, false)
    share().setSharers(ids)
    useDrawingStore.getState().prune(ids)
    liveSound(before, ids)
  }

  /** O som de quando alguém abre ou encerra uma transmissão (a minha tem o som dela no botão). */
  function liveSound(before: string[], now: string[]): void {
    const others = (ids: string[]): string[] => ids.filter((id) => !isMe(id))
    if (others(now).length < others(before).length) return playSound('liveEnd')
    const started = others(now).find((id) => !before.includes(id))
    if (started) playLiveStart(useParticipantsStore.getState().people.find((p) => p.id === started))
  }

  /** A chamada acabou: esquece quem transmitia. */
  function forget(): void {
    onMedia = []
    hold.keep([])
  }

  /** O som do aparelho junto com a minha tela (docs/adr/0122). Sem ele a tela continua, e a pessoa fica sabendo. */
  async function shareSound(callId: string): Promise<void> {
    const sharing = (): boolean => share().sharing && session().callId === callId
    const sent = await deps.api
      .getScreenToken(callId)
      .then(({ token }) => !sharing() || deps.media.shareScreenAudio(deps.liveKitUrl, token))
      .catch(() => false)
    if (!sent && sharing()) notice('Sua tela está sendo transmitida sem o som do aparelho.')
  }

  /** Liga ou desliga a transmissão da minha tela; sem permissão de captura, avisa e fica desligada. */
  async function toggleScreenShare(): Promise<void> {
    const next = !share().sharing
    const blocked = next && streamBlockReason(usePublishStore.getState().canStream)
    if (blocked) return notice(blocked)
    toggling = true
    try {
      await deps.media.setScreenShareEnabled(next)
      setLive(next)
    } catch {
      share().setSharing(false)
      // A captura pode ter começado antes da falha (a chamada caiu no meio): desliga para não deixar o serviço de tela preso.
      await deps.media.setScreenShareEnabled(false).catch(() => {})
      return notice('Não foi possível transmitir a tela. Permita a captura de tela quando o Android pedir.')
    } finally {
      toggling = false
    }
    if (next) playSound('liveStart')
    const callId = session().callId
    if (next && callId) await shareSound(callId)
  }

  /** Assiste à transmissão de alguém, junto com as que já estão abertas. */
  function watchScreen(userId: string): void {
    const { watching, setWatching } = share()
    if (watching.includes(userId)) return
    receive(userId, true)
    setWatching([...watching, userId])
  }

  function stopWatching(...userIds: string[]): void {
    const { watching, setWatching } = share()
    userIds.forEach((id) => receive(id, false))
    setWatching(watching.filter((id) => !userIds.includes(id)))
  }

  /** Saí da tela da chamada: só a da miniatura continua (as outras param de baixar e de tocar). */
  function keepMainScreen(): void {
    const main = mainScreen(share())
    const others = share().watching.filter((id) => id !== main)
    if (others.length > 0) stopWatching(...others)
  }

  /** Começa ou para de receber uma transmissão e conta ao servidor: é dele que sai o "quem está assistindo" dos outros. */
  function receive(sharerId: string, watching: boolean): void {
    deps.media.watchScreen(sharerId, watching)
    const { callId } = session()
    if (callId) deps.ws.send('call:screen_watch', { call_id: callId, sharer_id: sharerId, watching })
  }

  /** Perdi o direito de transmitir. */
  const stop = async (): Promise<void> => (share().sharing ? toggleScreenShare() : undefined)

  return { toggleScreenShare, watchScreen, stopWatching, keepMainScreen, stop, followMedia, forget, dispose: stopAnnounced }
}
