import { useNoteMusicEditor } from '../store/noteMusicEditorStore'
import NoteMusicModal from './NoteMusicModal'

/** A janela da música da nota pedida pelo cartão de perfil. Montado uma vez no App. */
export default function NoteMusicHost(): React.JSX.Element | null {
  const target = useNoteMusicEditor((s) => s.target)
  const close = useNoteMusicEditor((s) => s.close)
  return target && <NoteMusicModal target={target} onClose={close} />
}
