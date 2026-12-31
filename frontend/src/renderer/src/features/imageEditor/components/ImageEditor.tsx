import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { trapTab } from '../../../shared/lib/focusTrap'
import { useModalBehavior } from '../../../shared/hooks/useModalBehavior'
import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import ConfirmModal from '../../friends/components/ConfirmModal'
import { useEditHistory } from '../hooks/useEditHistory'
import { useEditOutput } from '../hooks/useEditOutput'
import { usePhoto } from '../hooks/usePhoto'
import { editorKey, ownerOf } from '../lib/editorKeys'
import { isUntouched, ORIGINAL } from '../lib/editState'
import { DEFAULT_PEN } from '../lib/strokes'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import CropBar from './CropBar'
import CropOverlay from './CropOverlay'
import EditorStage from './EditorStage'
import EditorTopBar, { type EditorMode } from './EditorTopBar'
import PenBar from './PenBar'
import PenSurface from './PenSurface'

/** Editor de foto em tela cheia: a foto no meio, as ferramentas em cima e as opções embaixo. */
function ImageEditor({
  request,
  onDone
}: {
  request: EditRequest
  onDone: (result: EditResult | null) => void
}): React.JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const { photo, failed } = usePhoto(request.original)
  const history = useEditHistory(request.state)
  const [mode, setMode] = useState<EditorMode>(null)
  // O foco fica no editor: a peça que some ao trocar de ferramenta o levaria embora.
  const show = (next: EditorMode): void => {
    root.current?.focus()
    setMode(next)
  }
  const [pen, setPen] = useState(DEFAULT_PEN)
  const [leaving, setLeaving] = useState(false)
  const output = useEditOutput(photo, history.now, onDone)
  const ready = photo !== null && !output.busy

  const leave = (): void => (history.changed ? setLeaving(true) : onDone(null))
  /** Esc e Enter saem primeiro da ferramenta aberta; depois, do editor. */
  const back = (): void => (mode ? show(null) : leave())
  const confirm = (): void => (mode ? show(null) : output.finish())
  useModalBehavior(true, output.busy ? undefined : back, root)

  const onKeyDown = (e: React.KeyboardEvent): void => {
    trapTab(e, root.current)
    const action = editorKey(e, ownerOf(e.target as Element))
    if (!action || !ready) return
    e.preventDefault()
    if (action === 'undo') history.undo()
    else confirm()
  }

  return (
    <>
      {createPortal(
        <div
          ref={root}
          role="dialog"
          tabIndex={-1}
          aria-modal="true"
          aria-label="Editar foto"
          onKeyDown={onKeyDown}
          className="app-no-drag on-media fixed inset-x-0 bottom-0 z-50 flex flex-col bg-black text-normal"
          style={{ top: 'var(--titlebar-height, 0px)' }}
        >
          <EditorTopBar
            mode={mode}
            onMode={show}
            ready={ready}
            canUndo={history.canUndo}
            onUndo={history.undo}
            onDownload={output.download}
            onClose={leave}
          />
          <EditorStage photo={photo} state={history.shown} whole={mode === 'crop'}>
            {(viewport) => (
              <>
                {mode === 'crop' && photo && <CropOverlay stage={viewport.stage} history={history} natural={photo.natural} />}
                {mode === 'pen' && <PenSurface viewport={viewport} history={history} pen={pen} />}
              </>
            )}
          </EditorStage>
          {!photo && !failed && <Spinner className="absolute inset-0 m-auto" />}
          <EditorFooter>
            {(failed ?? output.error) && (
              <p role="alert" className="text-center text-ds-sm text-danger">
                {failed ?? output.error}
              </p>
            )}
            {mode && photo && (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {mode === 'crop' && <CropBar history={history} natural={photo.natural} />}
                {mode === 'pen' && <PenBar pen={pen} onPen={setPen} />}
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              {!isUntouched(history.now) && (
                <Button type="button" variant="ghost" disabled={!ready} onClick={() => history.apply(ORIGINAL)}>
                  Voltar ao original
                </Button>
              )}
              <Button type="button" loading={output.busy} disabled={!ready} onClick={output.finish}>
                Concluir
              </Button>
            </div>
          </EditorFooter>
        </div>,
        document.body
      )}
      <ConfirmModal
        open={leaving}
        title="Descartar a edição?"
        confirmLabel="Descartar"
        onConfirm={() => onDone(null)}
        onClose={() => setLeaving(false)}
      >
        O que você mudou agora nesta foto vai se perder.
      </ConfirmModal>
    </>
  )
}

function EditorFooter({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex shrink-0 flex-col gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">{children}</div>
  )
}

export default ImageEditor
