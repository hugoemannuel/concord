import { lazy, Suspense } from 'react'
import { useImageEditorStore } from '../store/imageEditorStore'

const ImageEditor = lazy(() => import('./ImageEditor'))

/** O editor de foto, aberto de qualquer campo que anexa imagem (conversa, post de fórum, comentário). */
function ImageEditorHost(): React.JSX.Element | null {
  const request = useImageEditorStore((s) => s.request)
  const finish = useImageEditorStore((s) => s.finish)
  if (!request) return null
  return (
    <Suspense fallback={null}>
      <ImageEditor request={request} onDone={finish} />
    </Suspense>
  )
}

export default ImageEditorHost
