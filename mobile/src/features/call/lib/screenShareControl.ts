import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { usePublishStore } from '../store/publishStore'
import { useScreenShareStore } from '../store/screenShareStore'
import type { ControllerDeps } from './controllerDeps'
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
    liveSound(before, ids)
  }

  /** O som de quando alguém abre ou encerra uma transmissão (a minha tem o som dela no botão). */
  function liveSound(before: string[], now: string[]): void {
    const others = (ids: string[]): number => ids.filter((id) => !isMe(id)).length
    if (others(now) > others(before)) playSound('liveStart')
    else if (others(now) < others(before)) playSound('liveEnd')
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

  /** Assiste à transmissão de alguém (null para de assistir). Uma de cada vez. */
  function watchScreen(userId: string | null): void {
    const { watching, setWatching } = share()
    for (const id of watching) if (id !== userId) receive(id, false)
    if (userId) receive(userId, true)
    setWatching(userId ? [userId] : [])
  }

  /** Começa ou para de receber uma transmissão e conta ao servidor: é dele que sai o "quem está assistindo" dos outros. */
  function receive(sharerId: string, watching: boolean): void {
    deps.media.watchScreen(sharerId, watching)
    const { callId } = session()
    if (callId) deps.ws.send('call:screen_watch', { call_id: callId, sharer_id: sharerId, watching })
  }

  /** Perdi o direito de transmitir. */
  const stop = async (): Promise<void> => (share().sharing ? toggleScreenShare() : undefined)

  return { toggleScreenShare, watchScreen, stop, followMedia, forget, dispose: stopAnnounced }
}
