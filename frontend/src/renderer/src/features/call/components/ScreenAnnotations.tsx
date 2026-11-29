import type { CallUserInfo } from '../store/callStore'
import { useCallStore } from '../store/callStore'
import { selectVisibleStrokes, useAnnotationStore } from '../store/annotationStore'
import ScreenAnnotationCanvas from './ScreenAnnotationCanvas'
import ScreenAnnotationToolbar from './ScreenAnnotationToolbar'

/** Camada de desenho da transmissão (Epic Pen) e a barra de ferramentas quando ativa. */
export default function ScreenAnnotations({ user }: { user: CallUserInfo }): React.JSX.Element | null {
  const callId = useCallStore((s) => s.callId) ?? ''
  const isDrawing = useAnnotationStore((s) => Boolean(s.drawingActive[user.id]))
  const hasStrokes = useAnnotationStore((s) => selectVisibleStrokes(user.id)(s).length > 0)
  const toggleDrawing = useAnnotationStore((s) => s.toggleDrawing)
  if (!isDrawing && !hasStrokes) return null
  return (
    <>
      <ScreenAnnotationCanvas sharerId={user.id} callId={callId} isDrawingMode={isDrawing} />
      {isDrawing && (
        <ScreenAnnotationToolbar
          sharerId={user.id}
          callId={callId}
          onClose={() => toggleDrawing(user.id)}
          className="absolute bottom-12 left-1/2 -translate-x-1/2"
        />
      )}
    </>
  )
}
