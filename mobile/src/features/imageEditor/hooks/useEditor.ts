import { useState } from 'react'
import type { PlacedLayer } from '../lib/layers'
import type { PickedPicture } from '../lib/pictures'
import { DEFAULT_PEN } from '../lib/strokes'
import type { EditRequest, EditResult } from '../store/imageEditorStore'
import { useEditHistory } from './useEditHistory'
import { useEditOutput } from './useEditOutput'
import { useItems } from './useItems'
import { usePhoto } from './usePhoto'
import { usePictureTool } from './usePictureTool'
import { useTextTool } from './useTextTool'

/** Ferramenta aberta; null = vendo a foto e mexendo nas peças. */
export type EditorMode = 'crop' | 'pen' | 'text' | 'sticker' | null

/** O estado do editor de foto: a foto, a edição com o desfazer, a ferramenta aberta e a saída. */
export function useEditor(request: EditRequest, onDone: (result: EditResult | null) => void) {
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

  const show = (next: EditorMode): void => {
    items.select(null)
    text.finish()
    setTool(next === 'text' ? null : next)
    if (next === 'text') text.start()
  }
  const leave = (): void => (history.changed ? setLeaving(true) : onDone(null))
  /** O Voltar do Android fecha a ferramenta aberta; sem nenhuma, sai. */
  const back = (): void => {
    if (!mode) return leave()
    text.cancel()
    setTool(null)
  }

  return {
    photo,
    failed,
    problem: failed ?? output.error,
    history,
    items,
    text,
    pen,
    setPen,
    mode,
    show,
    /** Põe na foto a figurinha escolhida no seletor. */
    addPicture: (picked: Promise<PickedPicture>): void => {
      show(null)
      putPicture(picked)
    },
    /** Toque de novo na peça: o texto volta para o campo. */
    openItem: (item: PlacedLayer): void => {
      if (item.kind === 'text') text.start(item)
    },
    busy: output.busy,
    ready: photo !== null && !output.busy,
    leave,
    back,
    leaving,
    stay: (): void => setLeaving(false),
    finish: output.finish,
    download: output.download
  }
}

export type Editor = ReturnType<typeof useEditor>
