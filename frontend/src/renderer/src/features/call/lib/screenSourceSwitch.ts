import { useGameBroadcastStore } from '../../activity/store/gameBroadcastStore'
import { switchNativeSource } from './nativeLiveSwitch'
import { getOtherDisplayStream } from './rtc'
import { discardCapture, joinWindowSound } from './screenCapture'
import { explainPickFailure } from './screenPickFailure'
import type { ScreenShareQuality } from './screenShareQuality'
import { resetWindowAudio, type WindowAudio } from './windowAudio'

// Trocar a tela ou janela da minha live sem encerrá-la (docs/adr/0150): a antiga segue no
// ar com o seletor aberto, e quem desiste não perde nem a imagem nem o som. A sessão da
// live (screenShareSession) se registra aqui; o menu da transmissão chama switchScreenSource.

const FAILED = 'Não foi possível trocar. Sua transmissão continua como estava.'

export interface SourceSwitchDeps {
  /** Estou no ar, sem nada começando, e posso transmitir (avisa se não posso). */
  ready: () => boolean
  sharing: () => boolean
  /** A captura do Chromium no ar; null = a live é do motor nativo. */
  capture: () => MediaStream | null
  quality: () => ScreenShareQuality | null
  /** Põe a captura nova no lugar da que está no ar. */
  replace: (next: MediaStream, sound: WindowAudio | null) => Promise<void>
}

let run: () => Promise<void> = async () => {}

/** Abre o seletor para trocar o que a minha live mostra (sem live, nada acontece). */
export const switchScreenSource = (): Promise<void> => run()

export function registerSourceSwitch(deps: SourceSwitchDeps): void {
  // Sinal só da troca: o Chromium pode precisar assumir a live nativa com o seletor aberto.
  let switching = false
  run = async () => {
    if (switching || !deps.ready()) return
    switching = true
    try {
      const switched = await switchSource(deps)
      // O cartão do jogo não é mais dono do que está no ar.
      if (switched) useGameBroadcastStore.getState().set(null)
    } catch (err) {
      if (deps.sharing()) explainPickFailure(err, FAILED)
    } finally {
      switching = false
    }
  }
}

/** true = a live mostra outra coisa agora; false = desistiu ou ela acabou no meio. */
async function switchSource(deps: SourceSwitchDeps): Promise<boolean> {
  const before = deps.capture()
  if (!before) return switchNativeSource()
  // Só o que sobrou para a próxima captura: parar o helper do som calaria a live no ar.
  resetWindowAudio()
  const next = await getOtherDisplayStream(deps.quality())
  const sound = await joinWindowSound(next)
  if (deps.capture() !== before) {
    discardCapture(next, sound)
    return false
  }
  await deps.replace(next, sound)
  return true
}
