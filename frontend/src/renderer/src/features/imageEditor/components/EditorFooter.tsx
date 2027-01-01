import Button from '../../../shared/ui/Button'
import type { Editor } from '../hooks/useEditor'
import { isUntouched, ORIGINAL } from '../lib/editState'
import CropBar from './CropBar'
import ItemBar from './ItemBar'
import PenBar from './PenBar'
import { TextBar } from './TextWriter'

/** As opções da ferramenta aberta ou, sem ela, da peça escolhida. */
function ToolOptions({ editor }: { editor: Editor }): React.JSX.Element | null {
  const { mode, photo, history, items, text } = editor
  if (mode === 'crop') return photo && <CropBar history={history} natural={photo.natural} />
  if (mode === 'pen') return <PenBar pen={editor.pen} onPen={editor.setPen} />
  if (text.draft) return <TextBar draft={text.draft} tool={text} />
  return items.selected && <ItemBar item={items.selected} items={items} onOpen={editor.openItem} />
}

function EditorFooter({ editor }: { editor: Editor }): React.JSX.Element {
  const { history, ready, busy, problem, text } = editor
  return (
    <div className="flex shrink-0 flex-col gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
      {problem && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {problem}
        </p>
      )}
      <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <ToolOptions editor={editor} />
      </div>
      <div className="flex items-center justify-end gap-2">
        {!isUntouched(history.now) && !text.draft && (
          <Button type="button" variant="ghost" disabled={!ready} onClick={() => history.apply(ORIGINAL)}>
            Voltar ao original
          </Button>
        )}
        {text.draft ? (
          <Button type="button" onClick={() => editor.show(null)}>
            Pronto
          </Button>
        ) : (
          <Button type="button" loading={busy} disabled={!ready} onClick={editor.finish}>
            Concluir
          </Button>
        )}
      </div>
    </div>
  )
}

export default EditorFooter
