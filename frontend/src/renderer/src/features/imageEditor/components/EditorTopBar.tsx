import type { ComponentType } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import { CropIcon, DownloadIcon, PencilIcon, UndoIcon, XIcon, type IconProps } from '../../../shared/ui/icons'

/** Ferramenta aberta; null = só vendo a foto. */
export type EditorMode = 'crop' | 'pen' | null

const TOOLS: { mode: Exclude<EditorMode, null>; label: string; icon: ComponentType<IconProps> }[] = [
  { mode: 'crop', label: 'Recortar e girar', icon: CropIcon },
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

export interface TopBarProps {
  mode: EditorMode
  onMode: (mode: EditorMode) => void
  /** A foto abriu e nada está sendo gravado. */
  ready: boolean
  canUndo: boolean
  onUndo: () => void
  onDownload: () => void
  onClose: () => void
}

/** A barra de cima: fechar e desfazer de um lado, as ferramentas do outro. */
function EditorTopBar({ mode, onMode, ready, canUndo, onUndo, onDownload, onClose }: TopBarProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:gap-2 sm:px-4">
      <RoundButton icon={XIcon} label="Fechar" onClick={onClose} />
      <RoundButton icon={UndoIcon} label="Desfazer" disabled={!ready || !canUndo} onClick={onUndo} />
      <span className="flex-1" />
      <RoundButton icon={DownloadIcon} label="Baixar" disabled={!ready} onClick={onDownload} />
      {TOOLS.map((tool) => (
        <RoundButton
          key={tool.mode}
          icon={tool.icon}
          label={tool.label}
          on={mode === tool.mode}
          disabled={!ready}
          onClick={() => onMode(mode === tool.mode ? null : tool.mode)}
        />
      ))}
    </div>
  )
}

export default EditorTopBar
