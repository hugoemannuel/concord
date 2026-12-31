import type { TextTool } from '../hooks/useTextTool'
import type { TextLayer } from '../lib/layers'
import { MAX_TEXT, readableOn } from '../lib/texts'
import Choice from './Choice'
import { ColorChoices } from './PenBar'

interface WriterProps {
  draft: TextLayer
  tool: TextTool
}

/** O campo por cima da foto, com a cara que o texto vai ter. */
function TextWriter({ draft, tool, onReady }: WriterProps & { onReady: () => void }): React.JSX.Element {
  const onKeyDown = (e: React.KeyboardEvent): void => {
    // Enter põe o texto na foto; Shift+Enter quebra a linha. Compondo um acento, o Enter é do teclado do sistema.
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    onReady()
  }
  const look = draft.filled
    ? { backgroundColor: draft.color, color: readableOn(draft.color) }
    : { color: draft.color, textShadow: '0 0 6px rgba(0, 0, 0, 0.6)' }
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 p-4">
      <textarea
        autoFocus
        value={draft.text}
        maxLength={MAX_TEXT}
        rows={2}
        aria-label="Texto na foto"
        placeholder="Escreva…"
        onChange={(e) => tool.change({ text: e.target.value })}
        onKeyDown={onKeyDown}
        style={{ ...look, fontSize: 28, lineHeight: 1.25 }}
        className="focus-ring field-sizing-content max-h-full min-w-40 max-w-full resize-none rounded-lg px-4 py-2 text-center font-semibold placeholder:text-muted"
      />
    </div>
  )
}

/** Cor da letra e o fundo. */
export function TextBar({ draft, tool }: WriterProps): React.JSX.Element {
  return (
    <>
      <ColorChoices color={draft.color} onColor={(color) => tool.change({ color })} />
      <Choice label="Fundo" selected={draft.filled} onSelect={() => tool.change({ filled: !draft.filled })}>
        Fundo
      </Choice>
    </>
  )
}

export default TextWriter
