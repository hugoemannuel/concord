import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./VideoFill', () => ({
  default: ({ mirror }: { mirror?: boolean }) => <video data-mirror={String(Boolean(mirror))} />
}))

const camera = { meId: 'eu', stream: null as MediaStream | null, asked: [] as (string | null)[] }
vi.mock('../hooks/usePersonCamera', () => ({
  usePersonCamera: (userId: string | null) => {
    camera.asked.push(userId)
    return userId ? camera.stream : null
  },
  useMeId: () => camera.meId
}))

import { renderToStaticMarkup } from 'react-dom/server'
import ScreenCameraInset, { CameraInsetView } from './ScreenCameraInset'

const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }

describe('ScreenCameraInset (issue #796)', () => {
  beforeEach(() => {
    camera.stream = {} as MediaStream
    camera.asked = []
  })

  it('na tela cheia da live, mostra a câmera de quem transmite', () => {
    const html = renderToStaticMarkup(<ScreenCameraInset user={ana} isScreen inFullscreen />)
    expect(html).toContain('aria-label="Câmera de Ana"')
    expect(html).toContain('<video')
    expect(html).toContain('aria-label="Ocultar câmera"')
  })

  it('fora da tela cheia não aparece (a câmera já tem o próprio quadro)', () => {
    const html = renderToStaticMarkup(
      <ScreenCameraInset user={ana} isScreen inFullscreen={false} />
    )
    expect(html).toBe('')
    expect(camera.asked).toEqual([null])
  })

  it('na tela cheia de uma câmera não repete a câmera', () => {
    expect(
      renderToStaticMarkup(<ScreenCameraInset user={ana} isScreen={false} inFullscreen />)
    ).toBe('')
  })

  it('sem câmera ligada não aparece', () => {
    camera.stream = null
    expect(renderToStaticMarkup(<ScreenCameraInset user={ana} isScreen inFullscreen />)).toBe('')
  })
})

describe('CameraInsetView', () => {
  const stream = {} as MediaStream

  it('oculta, sobra só o botão de mostrar a câmera', () => {
    const html = renderToStaticMarkup(
      <CameraInsetView name="Ana" stream={stream} mirror={false} hidden onToggle={() => {}} />
    )
    expect(html).not.toContain('<video')
    expect(html).toContain('aria-label="Mostrar câmera"')
  })

  it('a minha câmera sai espelhada, como no meu quadro', () => {
    const html = renderToStaticMarkup(
      <CameraInsetView name="Eu" stream={stream} mirror hidden={false} onToggle={() => {}} />
    )
    expect(html).toContain('data-mirror="true"')
  })
})
