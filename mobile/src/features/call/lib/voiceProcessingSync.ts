import { useVoiceProcessingStore } from '../../voice/store/voiceProcessingStore'
import type { CallMedia } from './callMedia'
import type { MicProcessing } from './micProcessing'

const pick = ({ noiseSuppression, echoCancellation, autoGainControl }: MicProcessing): MicProcessing => ({
  noiseSuppression,
  echoCancellation,
  autoGainControl
})

const same = (a: MicProcessing, b: MicProcessing): boolean =>
  a.noiseSuppression === b.noiseSuppression && a.echoCancellation === b.echoCancellation && a.autoGainControl === b.autoGainControl

/**
 * Liga Configurações > Voz e áudio à mídia da chamada: manda o que vale agora, lê o que estava salvo no aparelho e
 * reaplica a cada mudança (no meio da chamada o microfone reinicia com o tratamento novo). Devolve o "desligar".
 */
export function bindVoiceProcessing(media: Pick<CallMedia, 'setMicProcessing'>, source = useVoiceProcessingStore): () => void {
  // Sem microfone agora (permissão, aparelho ocupado): vale na próxima vez que ele abrir.
  const apply = (s: MicProcessing): void => void media.setMicProcessing(pick(s)).catch(() => undefined)
  apply(source.getState())
  const off = source.subscribe((s, prev) => {
    if (!same(s, prev)) apply(s)
  })
  void source.getState().hydrate()
  return off
}
