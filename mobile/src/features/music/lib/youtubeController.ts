import { commandMessage, listenMessage, PLAYER, type PlayerNews } from './youtubePlayer'
import { syncStep, type SyncStep } from './youtubeSync'

const PLAY_RETRY_MS = 5000

interface ControllerDeps {
  post: (message: string) => void
  now: () => number
  /** Onde a música está agora para todo mundo, em segundos (negativo = não começou). */
  targetSec: () => number
  /** O navegador segurou o play (true) ou a música tocou (false). */
  onBlocked: (blocked: boolean) => void
}

/** Conduz um player: chama, dá o play na hora, acompanha o ponto e o volume. Porte do desktop, mais a pausa fora do app. */
export class YouTubeController {
  private state: number | null = null
  private time = 0
  private lastTime = 0
  private asked = false
  private askedAt = -Infinity
  private seekAt = -Infinity
  private volume: number | null = null
  private sentVolume: number | null = null

  constructor(private readonly deps: ControllerDeps) {}

  receive(news: PlayerNews): void {
    if (news.time !== undefined) this.time = news.time
    if (news.blocked) this.deps.onBlocked(true)
    if (news.state === undefined) return
    this.state = news.state
    if (news.state === PLAYER.playing) this.deps.onBlocked(false)
    this.pushVolume()
  }

  /** De tempos em tempos: chama o player até ele responder e mantém a sincronia. */
  tick(): void {
    if (this.state === null) return this.deps.post(listenMessage())
    if (this.lostPlay()) this.asked = false
    const view = { state: this.state, time: this.time, advancing: this.time !== this.lastTime }
    this.lastTime = this.time
    const sinceSeekMs = this.deps.now() - this.seekAt
    this.run(syncStep({ view, targetSec: this.deps.targetSec(), asked: this.asked, sinceSeekMs }))
  }

  setVolume(volume: number): void {
    this.volume = volume
    this.pushVolume()
  }

  /** O app saiu da tela: o YouTube não deixa tocar com o vídeo escondido. */
  leaveScreen(): void {
    if (this.asked) this.deps.post(commandMessage('pauseVideo'))
  }

  /** De volta à tela: o próximo tick dá o play já no ponto dos outros. */
  returnToScreen(): void {
    this.asked = false
  }

  /** Pedi o play e o player nem saiu do lugar (computador engasgado): pede de novo. */
  private lostPlay(): boolean {
    return this.asked && this.state === PLAYER.cued && this.deps.now() - this.askedAt >= PLAY_RETRY_MS
  }

  private run(step: SyncStep): void {
    if (step.kind === 'play') {
      this.asked = true
      this.askedAt = this.deps.now()
      if (step.from !== null) this.seek(step.from)
      this.deps.post(commandMessage('playVideo'))
    } else if (step.kind === 'seek') {
      this.seek(step.to)
    }
  }

  private seek(to: number): void {
    this.seekAt = this.deps.now()
    this.deps.post(commandMessage('seekTo', to, true))
  }

  /** Só manda quando muda: a pessoa também pode mexer no volume pelo próprio player. */
  private pushVolume(): void {
    if (this.state === null || this.volume === null || this.volume === this.sentVolume) return
    const wasMuted = this.sentVolume === 0
    this.sentVolume = this.volume
    this.deps.post(commandMessage('setVolume', this.volume))
    if (this.volume === 0) this.deps.post(commandMessage('mute'))
    else if (wasMuted) this.deps.post(commandMessage('unMute'))
  }
}
