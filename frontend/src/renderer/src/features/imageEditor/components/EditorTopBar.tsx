import type { ComponentType } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import { CropIcon, DownloadIcon, PencilIcon, StickerIcon, TextIcon, UndoIcon, XIcon, type IconProps } from '../../../shared/ui/icons'
import type { Editor, EditorMode } from '../hooks/useEditor'

const TOOLS: { mode: Exclude<EditorMode, null>; label: string; icon: ComponentType<IconProps> }[] = [
  { mode: 'crop', label: 'Recortar e girar', icon: CropIcon },
  { mode: 'sticker', label: 'Figurinhas e emojis', icon: StickerIcon },
  { mode: 'text', label: 'Texto', icon: TextIcon },
  { mode: 'pen', label: 'Desenhar', icon: PencilIcon }
]

/** Botão redondo por cima da foto; ligado, fica na cor da marca. */
function RoundButton({
  on,
  ...props
}: { on?: boolean } & React.ComponentProps<typeof IconButton>): React.JSX.Element {
  return (
    <IconButton
      size="lg"
      variant="filled"
      aria-pressed={on}
      className={`rounded-full! ${on ? 'bg-brand! text-white!' : ''}`}
      {...props}
    />
  )
}

/** A barra de cima: fechar e desfazer de um lado, as ferramentas do outro. */
function EditorTopBar({
  editor
}: {
  editor: Pick<Editor, 'mode' | 'show' | 'ready' | 'history' | 'download' | 'leave'>
}): React.JSX.Element {
  const { mode, show, ready, history, download, leave } = editor
  return (
    <div className="flex shrink-0 items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:gap-2 sm:px-4">
      <RoundButton icon={XIcon} label="Fechar" onClick={leave} />
      <RoundButton icon={UndoIcon} label="Desfazer" disabled={!ready || !history.canUndo} onClick={history.undo} />
      <span className="flex-1" />
      <RoundButton icon={DownloadIcon} label="Baixar" disabled={!ready} onClick={download} />
      {TOOLS.map((tool) => (
        <RoundButton
          key={tool.mode}
          icon={tool.icon}
          label={tool.label}
          on={mode === tool.mode}
          disabled={!ready}
          onClick={() => show(mode === tool.mode ? null : tool.mode)}
        />
      ))}
    </div>
  )
}

export default EditorTopBar
