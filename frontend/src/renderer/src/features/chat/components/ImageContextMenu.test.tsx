import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.stubGlobal('window', {
  innerWidth: 1280,
  innerHeight: 720,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn()
})

vi.mock('../lib/imageClipboard', () => ({ copyImage: vi.fn() }))
vi.mock('../lib/downloadFile', () => ({ downloadAttachment: vi.fn() }))

// Mesmo truque do UserProfileContextMenu.test: lê o estado atual do zustand no SSR.
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { useImageMenuStore } from '../store/imageMenuStore'
import ImageContextMenu from './ImageContextMenu'

describe('ImageContextMenu', () => {
  beforeEach(() => {
    useImageMenuStore.setState({ target: null })
  })

  it('sem alvo, não renderiza nada', () => {
    expect(renderToStaticMarkup(<ImageContextMenu />)).toBe('')
  })

  it('com alvo copiável (PNG), mostra "Copiar imagem" e "Baixar imagem" acima dos outros menus', () => {
    useImageMenuStore
      .getState()
      .open({ attachmentId: 'att-1', contentType: 'image/png', filename: 'foto.png', x: 50, y: 60 })

    const html = renderToStaticMarkup(<ImageContextMenu />)

    expect(html).toContain('Copiar imagem')
    expect(html).toContain('Baixar imagem')
    expect(html).toContain('z-[80]')
    expect(html).toContain('role="menu"')
  })

  it('com alvo GIF, mostra só "Baixar imagem" (sem copiar)', () => {
    useImageMenuStore
      .getState()
      .open({ attachmentId: 'att-2', contentType: 'image/gif', filename: 'gato.gif', x: 50, y: 60 })

    const html = renderToStaticMarkup(<ImageContextMenu />)

    expect(html).toContain('Baixar imagem')
    expect(html).not.toContain('Copiar imagem')
  })

  it('perto do rodapé, sobe o menu inteiro considerando os dois itens', () => {
    useImageMenuStore
      .getState()
      .open({ attachmentId: 'att-1', contentType: 'image/png', filename: 'foto.png', x: 50, y: 710 })

    const html = renderToStaticMarkup(<ImageContextMenu />)

    expect(html).toContain('top:624px')
  })
})
