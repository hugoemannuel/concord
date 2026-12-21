import HotkeyKeys from '../../../shared/ui/HotkeyKeys'
import { MicIcon, MicOffIcon } from '../../../shared/ui/icons'
import { bindingLabels } from '../../settings/lib/keybinds'
import { isMacPlatform } from '../../settings/lib/shortcuts'
import { pushToTalkHint } from '../lib/pushToTalkCopy'
import { useCallStore } from '../store/callStore'
import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'

const LINE = 'flex flex-wrap items-center justify-center gap-1.5 px-3 pb-2 text-center text-ds-xs'

/**
 * Na tela da chamada: diz que o apertar para falar está ligado e qual é a tecla.
 * Sem aria-live: mudaria a cada toque, por cima da conversa.
 */
function PushToTalkHint(): React.JSX.Element | null {
  const prefs = usePushToTalkStore()
  const held = useTalkKeyStore((s) => s.held)
  const muted = useCallStore((s) => s.muted || !s.canSpeak)
  const state = pushToTalkHint({ prefs, held, muted })
  const keys = prefs.binding && (
    <HotkeyKeys labels={bindingLabels(prefs.binding, isMacPlatform())} />
  )

  if (state === 'hidden') return null
  if (state === 'no-key') {
    return (
      <p className={`${LINE} text-warning`}>
        Apertar para falar está sem tecla: por enquanto, vale a detecção de voz.
      </p>
    )
  }
  if (state === 'muted') {
    return (
      <p className={`${LINE} text-muted`}>
        <MicOffIcon size={12} /> Microfone mudo: {keys} não abre
      </p>
    )
  }
  return state === 'open' ? (
    <p className={`${LINE} text-success`}>
      <MicIcon size={12} /> Microfone aberto {keys}
    </p>
  ) : (
    <p className={`${LINE} text-muted`}>
      <MicOffIcon size={12} /> Segure {keys} para falar
    </p>
  )
}

export default PushToTalkHint
