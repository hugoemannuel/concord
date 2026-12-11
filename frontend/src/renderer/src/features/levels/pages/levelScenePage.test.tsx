import { describe, expect, it, vi } from 'vitest'

const react = vi.hoisted(() => ({ render: vi.fn() }))
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: react.render }) }))
vi.mock('../lib/sceneRunner', () => ({ runScene: vi.fn(() => () => {}) }))

import { renderToStaticMarkup } from 'react-dom/server'
import { screenSceneFor, type ScreenScene } from '../lib/screenScene'
import { startLevelScene, Title } from './levelScenePage'

const milestone = (): ScreenScene => ({ ...screenSceneFor(20, 19)!, drawsNumber: false, crown: false, shine: false })

describe('Title', () => {
  it('mostra o número e a faixa do marco', () => {
    const scene = milestone()
    const html = renderToStaticMarkup(<Title scene={scene} fontPx={100} />)
    expect(html).toContain('>20<')
    expect(html).toContain(scene.label)
    expect(html).not.toContain('visibility:hidden')
  })

  it('esconde o número quando a cena o desenha no canvas, mas guarda o lugar da coroa', () => {
    const html = renderToStaticMarkup(<Title scene={{ ...milestone(), drawsNumber: true, crown: true }} fontPx={96} />)
    expect(html).toContain('visibility:hidden')
    expect(html).toContain('height:32.4px')
  })

  it('lendário: coroa, letras espaçadas e brilho animado', () => {
    const scene = { ...screenSceneFor(100, 99)!, drawsNumber: false, shine: true }
    const html = renderToStaticMarkup(<Title scene={scene} fontPx={100} />)
    expect(html).toContain('LENDÁRIO')
    expect(html).toContain('letter-spacing:0.18em')
    expect(html).toContain('level-number-shine')
    expect(html).toMatch(/<svg|<img/)
  })
})

function fakePage(request?: { level: number; previous: number }, hasRoot = true) {
  const postMessage = vi.fn()
  const head = { appendChild: vi.fn() }
  const doc = {
    head,
    createElement: () => ({ textContent: '' }),
    getElementById: () => (hasRoot ? {} : null)
  } as unknown as Document
  const win = { __LEVEL_SCENE__: request, ReactNativeWebView: { postMessage } } as unknown as Window
  return { doc, win, postMessage, head }
}

describe('startLevelScene', () => {
  it('avisa o fim na hora quando o nível não tem cena', () => {
    const page = fakePage({ level: 7, previous: 6 })
    startLevelScene(page.doc, page.win)
    expect(page.postMessage).toHaveBeenCalledWith('done')
    expect(page.head.appendChild).toHaveBeenCalled()
  })

  it('avisa o fim na hora sem pedido de cena ou sem a raiz', () => {
    const semPedido = fakePage()
    startLevelScene(semPedido.doc, semPedido.win)
    expect(semPedido.postMessage).toHaveBeenCalledWith('done')
    const semRaiz = fakePage({ level: 20, previous: 19 }, false)
    startLevelScene(semRaiz.doc, semRaiz.win)
    expect(semRaiz.postMessage).toHaveBeenCalledWith('done')
  })

  it('com cena, renderiza e não avisa o fim antes da hora', () => {
    const page = fakePage({ level: 20, previous: 19 })
    react.render.mockClear()
    startLevelScene(page.doc, page.win)
    expect(react.render).toHaveBeenCalledTimes(1)
    expect(page.postMessage).not.toHaveBeenCalled()
  })
})
