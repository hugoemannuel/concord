import { useState, type RefObject } from 'react'
import { editorKey, ownerOf } from '../lib/editorKeys'
import type { PlacedLayer } from '../lib/layers'
import type { Photo } from '../lib/photo'
import type { PickedPicture } from '../lib/pictures'
import { DEFAULT_PEN, type Pen } from '../lib/strokes'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import { useEditHistory, type EditHistory } from './useEditHistory'
import { useEditOutput } from './useEditOutput'
import { useItems, type Items } from './useItems'
import { usePictureTool } from './usePictureTool'
import { usePhoto } from './usePhoto'
import { useTextTool, type TextTool } from './useTextTool'

/** Ferramenta aberta; null = vendo a foto e mexendo nas peças. */
export type EditorMode = 'crop' | 'pen' | 'text' | 'sticker' | null

export interface Editor {
  photo: Photo | null
  problem: string | null
  history: EditHistory
  items: Items
  text: TextTool
  /** Põe na foto a figurinha escolhida no seletor. */
  addPicture: (picked: Promise<PickedPicture>) => void
  pen: Pen
  setPen: (pen: Pen) => void
  mode: EditorMode
  show: (mode: EditorMode) => void
  /** Toque de novo na peça: o texto volta para o campo. */
  openItem: (item: PlacedLayer) => void
  busy: boolean
  ready: boolean
  /** Confirma a ferramenta aberta; sem nenhuma, conclui a edição. */
  confirm: () => void
  /** Esc: fecha a ferramenta aberta; sem nenhuma, sai. */
  back: () => void
  leave: () => void
  leaving: boolean
  stay: () => void
  finish: () => void
  download: () => void
  onKeyDown: (e: React.KeyboardEvent) => void
}

/** O estado do editor de foto: a foto, a edição com o desfazer, a ferramenta aberta e a saída. */
export function useEditor(
  request: EditRequest,
  onDone: (result: EditResult | null) => void,
  root: RefObject<HTMLElement | null>
): Editor {
  const { photo, failed } = usePhoto(request.original)
  const history = useEditHistory(request.state)
  const items = useItems(history)
  const text = useTextTool(photo?.natural, history.now, items)
  const putPicture = usePictureTool(photo?.natural, history.now, items)
  const output = useEditOutput(photo, history.now, onDone)
  const [tool, setTool] = useState<Exclude<EditorMode, 'text'>>(null)
  const [pen, setPen] = useState(DEFAULT_PEN)
  const [leaving, setLeaving] = useState(false)
  const mode: EditorMode = text.draft ? 'text' : tool
  const ready = photo !== null && !output.busy

  // O foco fica no editor: a peça que some ao trocar de ferramenta o levaria embora.
  const settle = (): void => {
    root.current?.focus()
    items.select(null)
  }
  const show = (next: EditorMode): void => {
    settle()
    text.finish()
    setTool(next === 'text' ? null : next)
    if (next === 'text') text.start()
  }
  const leave = (): void => (history.changed ? setLeaving(true) : onDone(null))
  const back = (): void => {
    if (!mode) return leave()
    text.cancel()
    settle()
    setTool(null)
  }
  const confirm = (): void => (mode ? show(null) : output.finish())

  const onKeyDown = (e: React.KeyboardEvent): void => {
    const action = ready ? editorKey(e, ownerOf(e.target as Element)) : null
    if (!action) return
    e.preventDefault()
    if (action === 'undo') history.undo()
    else confirm()
  }

  return {
    photo,
    problem: failed ?? output.error,
    history,
    items,
    text,
    addPicture: (picked) => {
      show(null)
      putPicture(picked)
    },
    pen,
    setPen,
    mode,
    show,
    openItem: (item) => item.kind === 'text' && text.start(item),
    busy: output.busy,
    ready,
    confirm,
    back,
    leave,
    leaving,
    stay: () => setLeaving(false),
    finish: output.finish,
    download: output.download,
    onKeyDown
  }
}
