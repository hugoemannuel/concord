import { describe, expect, it } from 'vitest'
import { menuKeyAction, menuPosition } from './menuPosition'

describe('menuPosition', () => {
  const viewport = { width: 1280, height: 720 }
  const menu = { width: 220, height: 200 }

  it('abre embaixo do botão, alinhado pela direita dele', () => {
    const anchor = { top: 100, bottom: 132, left: 900, right: 932 }
    expect(menuPosition(anchor, menu, viewport)).toEqual({ left: 712, top: 136 })
  })

  it('sem espaço embaixo: abre em cima do botão', () => {
    const anchor = { top: 600, bottom: 632, left: 900, right: 932 }
    expect(menuPosition(anchor, menu, viewport).top).toBe(396)
  })

  it('não sai da tela na esquerda (tela estreita) nem na direita', () => {
    const narrow = { width: 360, height: 640 }
    expect(menuPosition({ top: 10, bottom: 42, left: 0, right: 40 }, menu, narrow).left).toBe(8)
    expect(menuPosition({ top: 10, bottom: 42, left: 340, right: 400 }, menu, narrow).left).toBe(
      132
    )
  })

  it('menu mais alto que a tela: fica colado na margem de cima', () => {
    const anchor = { top: 300, bottom: 332, left: 900, right: 932 }
    expect(menuPosition(anchor, { width: 220, height: 900 }, viewport).top).toBe(8)
  })
})

describe('menuKeyAction', () => {
  it('Esc e Tab fecham o menu', () => {
    expect(menuKeyAction('Escape', 0, 4)).toBe('close')
    expect(menuKeyAction('Tab', 2, 4)).toBe('close')
  })

  it('setas, Home e End andam entre os itens, dando a volta', () => {
    expect(menuKeyAction('ArrowDown', 3, 4)).toBe(0)
    expect(menuKeyAction('ArrowUp', 0, 4)).toBe(3)
    expect(menuKeyAction('End', 0, 4)).toBe(3)
  })

  it('outras teclas (Enter, letras) seguem para o item', () => {
    expect(menuKeyAction('Enter', 0, 4)).toBeNull()
    expect(menuKeyAction('a', 0, 4)).toBeNull()
  })
})
