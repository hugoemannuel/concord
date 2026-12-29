import { showToast } from '../../../shared/store/toastStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { micBlockReason } from '../lib/publishPermissions'
import { usePublishStore } from '../store/publishStore'
import { useMyVoice } from './useMyVoice'

/** O botão do microfone na chamada: impedido de falar, fica desligado e o toque diz o motivo no lugar de não fazer nada. */
export function useMicButton(): { off: boolean; blocked: boolean; label: string; press: () => void } {
  const canSpeak = usePublishStore((s) => s.canSpeak)
  const { serverMuted } = useMyVoice()
  const muted = useVoiceControlsStore((s) => s.muted)
  const toggleMute = useVoiceControlsStore((s) => s.toggleMute)
  const reason = micBlockReason({ canSpeak, serverMuted })
  const off = muted || reason !== null
  return {
    off,
    blocked: reason !== null,
    label: off ? 'Ativar microfone' : 'Silenciar microfone',
    press: () => (reason ? showToast(reason, 'error') : void toggleMute())
  }
}
