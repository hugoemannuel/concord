import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const mock = vi.hoisted(() => ({
  music: {} as Record<string, unknown>,
  youtube: {} as Record<string, unknown>,
  player: {} as Record<string, unknown>
}))
vi.mock('../store/musicStore', () => ({ useMusicStore: (select: (s: unknown) => unknown) => select(mock.music) }))
vi.mock('../store/youtubeMusicStore', () => ({
  useYouTubeMusicStore: (select: (s: unknown) => unknown) => select(mock.youtube)
}))
vi.mock('../../call/store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) => select({ deafened: false })
}))
vi.mock('../hooks/useCallMusic', () => ({ useCallMusic: () => {} }))
vi.mock('../hooks/useMusicDucking', () => ({ useMusicDucking: () => 1 }))
vi.mock('../hooks/useYouTubePlayer', () => ({ useYouTubePlayer: () => ({ ref: { current: null }, ...mock.player }) }))

import { renderToReadableStream } from 'react-dom/server'
import YouTubeMusicHost from './YouTubeMusicHost'

const SRC = 'https://www.youtube-nocookie.com/embed/kXYiU_JCYtU'
const playing = (embed: boolean): Record<string, unknown> => ({
  state: { channel_id: 'v1', now: { item: { id: 'n', video_id: 'kXYiU_JCYtU', title: 'Numb', embed }, started_at: 0 } }
})
const render = async (): Promise<string> => {
  const stream = await renderToReadableStream(<YouTubeMusicHost />)
  await stream.allReady
  // Remove marcadores <!--$--><!--/$--> emitidos pelo Suspense no streaming.
  return (await new Response(stream).text()).replace(/<!--[\s\S]*?-->/g, '')
}

beforeAll(() => {
  vi.stubGlobal('document', { documentElement: {} })
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '32px' }))
  vi.stubGlobal('window', { innerWidth: 360, innerHeight: 740 })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})

describe('YouTubeMusicHost', () => {
  beforeEach(() => {
    mock.music = playing(true)
    mock.youtube = { stoppedId: null, stop: vi.fn() }
    mock.player = { src: SRC, blocked: false }
  })

  it('só abre na música que depende do player e que não parei de ouvir', async () => {
    expect(await render()).toContain(SRC)
    mock.youtube.stoppedId = 'n'
    expect(await render()).toBe('')
    mock.youtube.stoppedId = null
    mock.music = playing(false)
    expect(await render()).toBe('')
    mock.music = { state: null }
    expect(await render()).toBe('')
  })

  it('segue as regras do player: identifica o site e mostra o vídeo com 200 px ou mais', async () => {
    const html = await render()
    expect(html).toMatch(/referrerpolicy="strict-origin-when-cross-origin"/i)
    expect(html).toContain('min-h-[200px]')
    expect(html).toContain('Parar de ouvir')
  })

  it('pede o play só quando o navegador segura a música', async () => {
    expect(await render()).not.toContain('Dê play')
    mock.player.blocked = true
    expect(await render()).toContain('Dê play no vídeo para ouvir junto.')
  })

  it('endereço de vídeo inválido não abre nada', async () => {
    mock.player.src = null
    expect(await render()).toBe('')
  })
})
