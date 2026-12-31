import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useRoom } from '../hooks/useRoom'
import type { EditState } from '../lib/editState'
import { dropLayer } from '../lib/layers'
import type { Photo } from '../lib/photo'
import { renderScene } from '../lib/renderScene'
import { viewportOf, viewScale, type Viewport } from '../lib/viewport'

function StageCanvas({ photo, state, viewport }: { photo: Photo; state: EditState; viewport: Viewport }): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const { stage, view, image } = viewport
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(stage.width * dpr)
    canvas.height = Math.round(stage.height * dpr)
    const scale = viewScale(viewport) * dpr
    renderScene(ctx, { source: photo.preview, natural: photo.natural, image, state, view, scale })
  })
  return <canvas ref={ref} role="img" aria-label="Prévia da foto" className="absolute inset-0 h-full w-full" />
}

/** A foto no maior tamanho que cabe, com a ferramenta em uso por cima. */
function EditorStage({
  photo,
  state,
  whole,
  hidden,
  children
}: {
  photo: Photo | null
  state: EditState
  /** Mostra a foto inteira (recortando) em vez do pedaço que vai ser enviado. */
  whole: boolean
  /** A peça que está no campo de texto não aparece na foto enquanto isso. */
  hidden?: string
  children: (viewport: Viewport) => ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const room = useRoom(ref)
  const drawn = hidden ? { ...state, layers: dropLayer(state.layers, hidden) } : state
  const viewport = photo && room && viewportOf(photo.natural, state, room, whole)
  return (
    // A folga das bordas deixa as alças do recorte inteiras na tela.
    <div className="min-h-0 flex-1 p-6">
      <div ref={ref} className="flex h-full w-full items-center justify-center">
        {photo && viewport && (
          <div className="relative shrink-0 select-none" style={viewport.stage}>
            <StageCanvas photo={photo} state={drawn} viewport={viewport} />
            {children(viewport)}
          </div>
        )}
      </div>
    </div>
  )
}

export default EditorStage
