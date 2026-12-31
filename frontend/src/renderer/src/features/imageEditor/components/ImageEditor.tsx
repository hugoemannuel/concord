import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { trapTab } from '../../../shared/lib/focusTrap'
import { useModalBehavior } from '../../../shared/hooks/useModalBehavior'
import Spinner from '../../../shared/ui/Spinner'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { useEditor, type Editor } from '../hooks/useEditor'
import type { Photo } from '../lib/photo'
import type { Viewport } from '../lib/viewport'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import CropOverlay from './CropOverlay'
import EditorFooter from './EditorFooter'
import EditorStage from './EditorStage'
import EditorTopBar from './EditorTopBar'
import ItemsSurface from './ItemsSurface'
import PenSurface from './PenSurface'
import PicturePicker from './PicturePicker'
import TextWriter from './TextWriter'

/** A ferramenta em uso, por cima da foto. */
function ActiveTool({ editor, photo, viewport }: { editor: Editor; photo: Photo; viewport: Viewport }): React.JSX.Element | null {
  const { mode, history } = editor
  if (mode === 'crop') return <CropOverlay stage={viewport.stage} history={history} natural={photo.natural} />
  if (mode === 'pen') return <PenSurface viewport={viewport} history={history} pen={editor.pen} />
  if (mode === 'text') return null
  return <ItemsSurface viewport={viewport} history={history} items={editor.items} onOpen={editor.openItem} />
}

/** Editor de foto em tela cheia: a foto no meio, as ferramentas em cima e as opções embaixo. */
function ImageEditor({
  request,
  onDone
}: {
  request: EditRequest
  onDone: (result: EditResult | null) => void
}): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const editor = useEditor(request, onDone, root)
  const { photo, problem, history, mode, text } = editor
  useModalBehavior(true, editor.busy ? undefined : editor.back, root)

  return (
    <>
      {createPortal(
        <div
          ref={root}
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-label="Editar foto"
          onKeyDown={(e) => {
            trapTab(e, root.current)
            editor.onKeyDown(e)
          }}
          className="app-no-drag on-media fixed inset-x-0 bottom-0 z-50 flex flex-col bg-black text-normal"
          style={{ top: 'var(--titlebar-height, 0px)' }}
        >
          <EditorTopBar editor={editor} />
          <div className="relative flex min-h-0 flex-1 flex-col">
            <EditorStage photo={photo} state={history.shown} whole={mode === 'crop'} hidden={text.draft?.id}>
              {(viewport) => photo && <ActiveTool editor={editor} photo={photo} viewport={viewport} />}
            </EditorStage>
            {text.draft && <TextWriter draft={text.draft} tool={text} onReady={editor.confirm} />}
            {mode === 'sticker' && <PicturePicker onPick={editor.addPicture} onClose={editor.back} />}
            {!photo && !problem && <Spinner className="absolute inset-0 m-auto" />}
          </div>
          <EditorFooter editor={editor} />
        </div>,
        document.body
      )}
      <ConfirmModal
        open={editor.leaving}
        title="Descartar a edição?"
        confirmLabel="Descartar"
        onConfirm={() => onDone(null)}
        onClose={editor.stay}
      >
        O que você mudou agora nesta foto vai se perder.
      </ConfirmModal>
    </>
  )
}

export default ImageEditor
