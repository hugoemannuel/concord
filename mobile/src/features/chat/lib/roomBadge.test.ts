import { roomBadge } from './roomBadge'

describe('roomBadge', () => {
  it('menção ganha das não lidas; silenciado só mostra menção; sem nada, sem selo', () => {
    expect(roomBadge(2, 9, true)).toEqual({ count: 2, label: '2 menções' })
    expect(roomBadge(0, 1, false)).toEqual({ count: 1, label: '1 mensagem não lida' })
    expect(roomBadge(0, 9, true)).toBeNull()
    expect(roomBadge(0, 0, false)).toBeNull()
  })
})
