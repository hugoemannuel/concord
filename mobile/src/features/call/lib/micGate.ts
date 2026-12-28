import { usePushToTalkStore } from '../../voice/store/pushToTalkStore'
import { useTalkButtonStore } from '../../voice/store/talkButtonStore'
import type { CallMedia } from './callMedia'

/**
 * A mídia da chamada com o "Apertar para falar" por cima: o microfone que a chamada pediu só abre de fato com o botão
 * apertado. Mudo, moderação e permissão continuam valendo antes (quem não pode falar não abre apertando), e o servidor
 * não é avisado a cada aperto: soltar não é ficar mudo.
 */
export function gateMic(media: CallMedia): CallMedia {
  let wanted = false
  const open = (): boolean => usePushToTalkStore.getState().mode !== 'push' || useTalkButtonStore.getState().open
  const apply = (): Promise<void> => media.setMicEnabled(wanted && open())
  let last = open()
  const onChange = (): void => {
    if (open() === last) return
    last = open()
    if (wanted) void apply().catch(() => undefined)
  }
  usePushToTalkStore.subscribe(onChange)
  useTalkButtonStore.subscribe(onChange)
  return {
    ...media,
    setMicEnabled(on) {
      wanted = on
      return apply()
    },
    disconnect() {
      wanted = false
      return media.disconnect()
    }
  }
}
