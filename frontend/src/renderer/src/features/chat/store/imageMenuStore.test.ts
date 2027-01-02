import { beforeEach, describe, expect, it, vi } from 'vitest'
import { imageMenuHandler, useImageMenuStore } from './imageMenuStore'

function fakeEvent(): React.MouseEvent {
  return {
    clientX: 120,
    clientY: 80,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn()
  } as unknown as React.MouseEvent
}

describe('imageMenuHandler', () => {
  beforeEach(() => {
    useImageMenuStore.setState({ target: null })
  })

  it('PNG: abre o menu na posição do clique com nome do arquivo e não deixa o evento subir', () => {
    const e = fakeEvent()
    imageMenuHandler('att-1', 'image/png', 'foto.png')(e)

    expect(e.preventDefault).toHaveBeenCalled()
    expect(e.stopPropagation).toHaveBeenCalled()
    expect(useImageMenuStore.getState().target).toEqual({
      attachmentId: 'att-1',
      contentType: 'image/png',
      filename: 'foto.png',
      x: 120,
      y: 80
    })
  })

  it('GIF: também abre o menu para permitir baixar a imagem', () => {
    const e = fakeEvent()
    imageMenuHandler('att-2', 'image/gif', 'gato.gif')(e)

    expect(e.preventDefault).toHaveBeenCalled()
    expect(e.stopPropagation).toHaveBeenCalled()
    expect(useImageMenuStore.getState().target).toEqual({
      attachmentId: 'att-2',
      contentType: 'image/gif',
      filename: 'gato.gif',
      x: 120,
      y: 80
    })
  })
})
