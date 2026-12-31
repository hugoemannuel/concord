import { createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Editor } from '../hooks/useEditor'
import { useEditor } from '../hooks/useEditor'
import { ORIGINAL, rotateRight } from '../lib/editState'
import type { TextLayer } from '../lib/layers'
import type { Photo } from '../lib/photo'
import type { EditResult } from '../store/imageEditorStore'
import EditorFooter from './EditorFooter'
import Workspace, { ActiveTool } from './Workspace'

vi.mock('../lib/itemCanvas', () => ({ itemSize: () => ({ width: 40, height: 20 }), drawItem: () => {} }))

const natural = { width: 400, height: 200 }
const viewport = { image: natural, view: { x: 0, y: 0, w: 400, h: 200 }, stage: natural }
const photo = { natural } as Photo
const text: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#ffffff', filled: true, x: 0.5, y: 0.5, size: 0.1, angle: 0 }

/** O editor de verdade, como fica antes de a foto abrir, com o que o teste mudar. */
function editorWith(over: Partial<Editor> = {}, state = ORIGINAL, onDone: (r: EditResult | null) => void = () => {}): Editor {
  let editor!: Editor
  function Probe(): null {
    editor = useEditor({ original: new File(['x'], 'a.png'), state }, onDone, createRef())
    return null
  }
  renderToStaticMarkup(<Probe />)
  return { ...editor, ...over }
}
const footer = (over: Partial<Editor>, state = ORIGINAL): string => renderToStaticMarkup(<EditorFooter editor={editorWith(over, state)} />)
const tool = (over: Partial<Editor>, state = ORIGINAL): string => renderToStaticMarkup(<ActiveTool editor={editorWith(over, state)} viewport={viewport} />)
const writing = (): Editor['text'] => ({ ...editorWith().text, draft: text })

describe('rodapé do editor', () => {
  it('mostra as opções da ferramenta aberta ou da peça escolhida', () => {
    expect(footer({ mode: 'crop', photo })).toContain('Espelhar')
    expect(footer({ mode: 'pen' })).toContain('Espessura')
    expect(footer({ mode: 'text', text: writing() })).toContain('Fundo')
    expect(footer({ items: { ...editorWith().items, selected: text } })).toContain('Editar texto')
  })

  it('escrevendo só há o Pronto; o Voltar ao original aparece depois de mexer', () => {
    const busy = footer({ mode: 'text', text: writing() }, rotateRight(ORIGINAL))
    expect(busy).toContain('Pronto')
    expect(busy).not.toContain('Concluir')
    expect(busy).not.toContain('Voltar ao original')
    expect(footer({ ready: true }, rotateRight(ORIGINAL))).toContain('Voltar ao original')
    expect(footer({ ready: true })).not.toContain('Voltar ao original')
  })

  it('o erro é lido pelo leitor de tela', () => {
    expect(footer({ problem: 'Não abriu.' })).toMatch(/role="alert"[^>]*>Não abriu\./)
  })
})

describe('palco', () => {
  it('cada ferramenta tem a sua área; sem nenhuma, as peças ficam ao alcance', () => {
    expect(tool({ mode: 'crop' })).toContain('Recorte: use as setas')
    expect(tool({ mode: 'pen' })).toContain('area-de-risco')
    expect(tool({ mode: 'text' })).toBe('')
    const items = { ...editorWith().items, selected: text }
    const pieces = tool({ items }, { ...ORIGINAL, layers: [text] })
    expect(pieces).toContain('aria-label="Texto: oi"')
    expect(pieces).toContain('aria-label="Apagar"')
  })

  it('espera a foto abrir; com o texto aberto, mostra o campo', () => {
    const area = (over: Partial<Editor>): string => renderToStaticMarkup(<Workspace editor={editorWith(over)} />)
    expect(area({})).toContain('animate-spin')
    expect(area({ problem: 'x' })).not.toContain('animate-spin')
    expect(area({ photo, text: writing(), mode: 'text' })).toContain('Texto na foto')
  })
})

describe('sair do editor', () => {
  it('sem mudança, Esc sai na hora', () => {
    const onDone = vi.fn()
    editorWith({}, ORIGINAL, onDone).back()
    expect(onDone).toHaveBeenCalledWith(null)
  })

  it('antes de a foto abrir, o teclado não confirma nada', () => {
    const e = { key: 'Enter', ctrlKey: false, metaKey: false, preventDefault: vi.fn(), target: { matches: () => false, closest: () => null } }
    editorWith().onKeyDown(e as unknown as React.KeyboardEvent)
    expect(e.preventDefault).not.toHaveBeenCalled()
  })
})
