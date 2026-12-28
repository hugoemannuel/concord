import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const runner = vi.hoisted(() => ({ runScene: vi.fn(() => () => {}) }))
vi.mock('../../levels/lib/sceneRunner', () => runner)

import { serverLevelScene } from '../lib/serverLevelScene'
import { serverSceneMarkup, startServerScene, type ServerSceneRequest } from './serverScenePage'

const size = { w: 390, h: 844 }
const markup = (request: ServerSceneRequest): string =>
  serverSceneMarkup(request, serverLevelScene(request.level), size)

describe('serverSceneMarkup', () => {
  it('mostra o nome, a contagem do nível anterior até o novo e o selo', () => {
    const html = markup({ level: 7, previous: 5, name: 'Brothers' })
    expect(html).toContain('>Brothers<')
    expect([...html.matchAll(/>(\d+)<\/span>/g)].map((m) => m[1])).toEqual(['5', '6', '7'])
    expect(html).toContain('Nível 7 do servidor<')
    expect(html).toContain('class="roll rolling"')
  })

  it('no marco, o nome da cena vem junto; e a tremida só nas faixas que tremem', () => {
    const milestone = markup({ level: 25, previous: 24, name: 'Sala' })
    expect(milestone).toContain('Nível 25 do servidor · Supernova')
    expect(milestone).toContain('level-shake')
    expect(markup({ level: 2, previous: 1, name: 'Sala' })).not.toContain('level-shake')
  })

  it('com ícone, a imagem por cima da inicial; o nome entra só como texto', () => {
    const html = markup({ level: 2, previous: 2, name: '<img onerror=x>', iconUrl: 'https://x/a?b="1"' })
    expect(html).not.toContain('<img onerror')
    expect(html).toContain('src="https://x/a?b=&#34;1&#34;"')
    expect(html).toContain('class="roll"')
    expect(markup({ level: 2, previous: 1, name: 'sala' })).not.toContain('<img')
  })
})

function fakePage(request?: ServerSceneRequest) {
  const postMessage = vi.fn()
  const root = { innerHTML: '' }
  const doc = {
    head: { appendChild: vi.fn() },
    createElement: () => ({ textContent: '' }),
    getElementById: () => root
  } as unknown as Document
  const win = {
    __SERVER_SCENE__: request,
    ReactNativeWebView: { postMessage },
    innerWidth: size.w,
    innerHeight: size.h,
    devicePixelRatio: 3
  } as unknown as Window
  return { doc, win, root, postMessage }
}

describe('startServerScene', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('toca a cena e avisa o fim só quando ela acaba', () => {
    const page = fakePage({ level: 7, previous: 6, name: 'Sala', inCall: true })
    startServerScene(page.doc, page.win)
    expect(page.root.innerHTML).toContain('Nível 7 do servidor')
    expect(runner.runScene).toHaveBeenCalledWith(page.root, expect.objectContaining({ ...size, inCall: true }))
    expect(page.postMessage).not.toHaveBeenCalled()
    vi.advanceTimersByTime(serverLevelScene(7).durationMs)
    expect(page.postMessage).toHaveBeenCalledWith('done')
  })

  it('sem pedido, avisa o fim na hora', () => {
    const page = fakePage()
    startServerScene(page.doc, page.win)
    expect(page.postMessage).toHaveBeenCalledWith('done')
  })
})
