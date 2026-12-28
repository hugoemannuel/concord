import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useScreenShareStore } from '../store/screenShareStore'
import type { ControllerDeps } from './controllerDeps'
import { playSound } from './sounds/soundPlayer'

const session = () => useCallSessionStore.getState()
const share = () => useScreenShareStore.getState()
const notice = (message: string): void => useCallNoticeStore.getState().show(message)

type Deps = Pick<ControllerDeps, 'api' | 'media' | 'ws' | 'liveKitUrl' | 'meId'>

/** As transmissões de tela da chamada: a minha e a que estou assistindo. */
export function createScreenShareControl(deps: Deps) {
  /** Ligando ou desligando pelo botão: a mídia avisa no meio, e quem fecha a conta é o próprio botão. */
  let toggling = false
  /** A mídia está mandando a minha tela agora? */
  let onAir = false
  deps.media.onScreens(onScreens)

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
    if (toggling || session().phase !== 'active' || onAir === share().sharing) return
    setLive(onAir)
  }

  /** Muda a lista de quem transmite: toca o som de quando alguém abre ou encerra uma transmissão. */
  function onScreens(ids: string[]): void {
    const before = share().sharers
    const me = deps.meId?.() ?? null
    const others = (list: string[]): string[] => list.filter((id) => id !== me)
    share().setSharers(ids)
    onAir = !!me && ids.includes(me)
    followMedia()
    if (others(ids).length > others(before).length) playSound('liveStart')
    else if (others(ids).length < others(before).length) playSound('liveEnd')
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
    if (watching && watching !== userId) deps.media.watchScreen(watching, false)
    if (userId) deps.media.watchScreen(userId, true)
    setWatching(userId)
  }

  return { toggleScreenShare, watchScreen, followMedia }
}
