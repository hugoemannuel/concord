import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { EditHistory } from '../hooks/useEditHistory'
import type { Editor } from '../hooks/useEditor'
import { ORIGINAL, type EditState } from '../lib/editState'
import { DEFAULT_PEN } from '../lib/strokes'
import CropBar from './CropBar'
import CropOverlay from './CropOverlay'
import EditorTopBar from './EditorTopBar'
import ItemBar from './ItemBar'
import PenBar from './PenBar'

const noop = (): void => {}
const history = (now: EditState): EditHistory => ({
  shown: now, now, changed: false, canUndo: false, apply: noop, preview: noop, settle: noop, undo: noop
})
const natural = { width: 400, height: 200 }
const bar = (over: Partial<Editor>, canUndo = true): string => {
  const editor = { mode: null, ready: true, show: noop, download: noop, leave: noop, history: { ...history(ORIGINAL), canUndo } }
  return renderToStaticMarkup(<EditorTopBar editor={{ ...editor, ...over }} />)
}
const buttonOf = (html: string, label: string): string =>
  html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))![0]

describe('barras do editor de foto', () => {
  it('a ferramenta aberta fica marcada; sem a foto, só dá para fechar', () => {
    expect(buttonOf(bar({ mode: 'crop' }), 'Recortar e girar')).toContain('aria-pressed="true"')
    expect(buttonOf(bar({ mode: 'crop' }), 'Desenhar')).toContain('aria-pressed="false"')
    const waiting = bar({ ready: false })
    expect(buttonOf(waiting, 'Fechar')).not.toContain('disabled=""')
    for (const label of ['Desfazer', 'Baixar', 'Recortar e girar', 'Figurinhas e emojis', 'Texto', 'Desenhar']) {
      expect(buttonOf(waiting, label), label).toContain('disabled=""')
    }
    expect(buttonOf(bar({}, false), 'Desfazer')).toContain('disabled=""')
  })

  it('a proporção escolhida fica marcada, em pé quando foi virada', () => {
    const html = (ratio: number | null): string =>
      renderToStaticMarkup(<CropBar history={history({ ...ORIGINAL, ratio })} natural={natural} />)
    expect(buttonOf(html(null), 'Livre')).toContain('aria-pressed="true"')
    expect(buttonOf(html(3 / 4), '3:4')).toContain('aria-pressed="true"')
    expect(buttonOf(html(3 / 4), 'Livre')).toContain('aria-pressed="false"')
  })

  it('cor e espessura têm nome para o leitor de tela', () => {
    const html = renderToStaticMarkup(<PenBar pen={DEFAULT_PEN} onPen={noop} />)
    expect(buttonOf(html, 'Vermelho')).toContain('aria-pressed="true"')
    expect(buttonOf(html, 'Média')).toContain('aria-pressed="true"')
    expect(buttonOf(html, 'Grossa')).toContain('aria-pressed="false"')
  })

  it('com a proporção travada só os cantos puxam', () => {
    const grips = (ratio: number | null): number =>
      renderToStaticMarkup(
        <CropOverlay viewport={{ image: natural, view: { x: 0, y: 0, w: 400, h: 200 }, stage: natural }} history={history({ ...ORIGINAL, ratio })} />
      ).match(/use as setas para ajustar/g)!.length
    expect(grips(null)).toBe(8)
    expect(grips(1)).toBe(4)
  })

  it('a peça escolhida tem os ajustes em botões', () => {
    const items = { selected: null, select: noop, put: noop, preview: noop, remove: noop }
    const item = { kind: 'text', id: 'a', text: 'oi', color: '#fff', filled: false, x: 0, y: 0, size: 1, angle: 0 } as const
    const html = renderToStaticMarkup(<ItemBar item={item} items={items} onOpen={noop} />)
    for (const label of ['Editar texto', 'Diminuir', 'Aumentar', 'Girar', 'Apagar']) expect(buttonOf(html, label)).toBeTruthy()
    const sticker = { ...item, kind: 'picture', picture: {} as ImageBitmap, aspect: 1, label: 'gato' } as const
    expect(renderToStaticMarkup(<ItemBar item={sticker} items={items} onOpen={noop} />)).not.toContain('Editar texto')
  })
})
