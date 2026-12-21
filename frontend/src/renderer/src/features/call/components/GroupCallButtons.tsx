import { CameraIcon, PhoneIcon, PhoneOffIcon } from '../../../shared/ui/icons'
import IconButton from '../../../shared/ui/IconButton'
import { useGroupCall, useInGroupCall } from '../hooks/useGroupCall'
import { useCallStore } from '../store/callStore'
import { startGroupCall } from '../store/groupCallActions'

/**
 * Ligar para o grupo, no topo da conversa: voz ou vídeo. Já na chamada, o botão sai dela; com
 * uma em andamento, quem convida a entrar é o aviso na conversa.
 */
function GroupCallButtons({ conversationId }: { conversationId: string }): React.JSX.Element | null {
  const inCall = useInGroupCall(conversationId)
  const running = useGroupCall(conversationId) !== undefined
  const endCall = useCallStore((s) => s.endCall)
  if (inCall) {
    return (
      <IconButton
        icon={PhoneOffIcon}
        label="Sair da chamada"
        variant="danger"
        className="text-danger!"
        onClick={endCall}
      />
    )
  }
  if (running) return null
  return (
    <>
      <IconButton
        icon={PhoneIcon}
        label="Iniciar chamada de voz"
        onClick={() => void startGroupCall(conversationId)}
      />
      <IconButton
        icon={CameraIcon}
        label="Iniciar chamada de vídeo"
        // No celular a câmera se liga já dentro da chamada: o nome do grupo precisa do espaço.
        className="max-sm:hidden"
        onClick={() => void startGroupCall(conversationId, true)}
      />
    </>
  )
}

export default GroupCallButtons
