import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Attachment } from '../api/messages'

const useMediaSrc = vi.fn()

vi.mock('../hooks/useMediaSrc', () => ({
  useMediaSrc: (...args: unknown[]) => useMediaSrc(...args)
}))
vi.mock('../hooks/useNearViewport', () => ({
  useNearViewport: () => true
}))

import MessageAttachments from './MessageAttachments'

const image = (over: Partial<Attachment> = {}): Attachment => ({
  id: 'img-1',
  kind: 'image',
  content_type: 'image/png',
  filename: 'foto.png',
  size_bytes: 2048,
  width: 800,
  height: 600,
  ...over
})

describe('MessageAttachments (imagem)', () => {
  it('renderiza a imagem com botão de abrir e o nome do arquivo', () => {
    useMediaSrc.mockReturnValue({ src: 'blob:foto', onError: vi.fn(), failed: false })

    const html = renderToStaticMarkup(<MessageAttachments attachments={[image()]} copyImages />)

    expect(html).toContain('src="blob:foto"')
    expect(html).toContain('alt="foto.png"')
    expect(html).toContain('title="foto.png"')
    expect(html).toContain('cursor-zoom-in')
  })

  it('quando a imagem falha, mostra o aviso de erro', () => {
    useMediaSrc.mockReturnValue({ src: null, onError: vi.fn(), failed: true })

    const html = renderToStaticMarkup(<MessageAttachments attachments={[image()]} copyImages />)

    expect(html).toContain('Não foi possível carregar a imagem.')
    expect(html).not.toContain('<img')
  })
})
