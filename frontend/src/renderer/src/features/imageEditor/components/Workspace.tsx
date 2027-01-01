import Spinner from '../../../shared/ui/Spinner'
import type { Editor } from '../hooks/useEditor'
import type { Viewport } from '../lib/viewport'
import CropOverlay from './CropOverlay'
import EditorStage from './EditorStage'
import ItemsSurface from './ItemsSurface'
import PenSurface from './PenSurface'
import TextWriter from './TextWriter'

/** A ferramenta em uso, por cima da foto. */
export function ActiveTool({ editor, viewport }: { editor: Editor; viewport: Viewport }): React.JSX.Element | null {
  const { mode, history } = editor
  if (mode === 'crop') return <CropOverlay viewport={viewport} history={history} />
  if (mode === 'pen') return <PenSurface viewport={viewport} history={history} pen={editor.pen} />
  if (mode === 'text') return null
  return <ItemsSurface viewport={viewport} history={history} items={editor.items} onOpen={editor.openItem} />
}

/** O meio do editor: a foto com a ferramenta em uso, o campo de texto ou a espera. */
function Workspace({ editor }: { editor: Editor }): React.JSX.Element {
  const { photo, problem, history, mode, text } = editor
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <EditorStage photo={photo} state={history.shown} whole={mode === 'crop'} hidden={text.draft?.id}>
        {(viewport) => <ActiveTool editor={editor} viewport={viewport} />}
      </EditorStage>
      {text.draft && <TextWriter draft={text.draft} tool={text} onReady={editor.confirm} />}
      {!photo && !problem && <Spinner className="absolute inset-0 m-auto" />}
    </div>
  )
}

export default Workspace
