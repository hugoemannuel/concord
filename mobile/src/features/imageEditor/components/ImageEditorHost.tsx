import { useImageEditorStore } from '../store/imageEditorStore'
import { ImageEditor } from './ImageEditor'

/** O editor de foto, aberto de qualquer tela que anexa imagem (conversa, post de fórum, comentário). */
export function ImageEditorHost() {
  const request = useImageEditorStore((s) => s.request)
  const finish = useImageEditorStore((s) => s.finish)
  return request ? <ImageEditor request={request} onDone={finish} /> : null
}
