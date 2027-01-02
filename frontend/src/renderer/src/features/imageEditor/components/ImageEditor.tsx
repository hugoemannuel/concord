import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { trapTab } from '../../../shared/lib/focusTrap'
import { useModalBehavior } from '../../../shared/hooks/useModalBehavior'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { useEditor } from '../hooks/useEditor'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import EditorFooter from './EditorFooter'
import EditorTopBar from './EditorTopBar'
import PicturePicker from './PicturePicker'
import Workspace from './Workspace'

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
          <Workspace editor={editor} />
          <EditorFooter editor={editor} />
        </div>,
        document.body
      )}
      {editor.mode === 'sticker' && <PicturePicker onPick={editor.addPicture} onClose={editor.back} />}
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
