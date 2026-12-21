import { describe, expect, it } from 'vitest'
import { roleTipPosition } from './roleTip'

const viewport = { width: 1000, height: 600 }
const at = (left: number, top: number): Parameters<typeof roleTipPosition>[0] => ({
  left,
  right: left + 18,
  top,
  bottom: top + 18
})

describe('roleTipPosition', () => {
  it('na metade esquerda abre para a direita, acima do ícone', () => {
    expect(roleTipPosition(at(100, 300), viewport)).toEqual({ left: 100, bottom: 306 })
  })

  it('na lista de membros (direita) cresce para a esquerda', () => {
    expect(roleTipPosition(at(900, 300), viewport)).toEqual({ right: 82, bottom: 306 })
  })

  it('perto do topo abre embaixo', () => {
    expect(roleTipPosition(at(100, 20), viewport)).toEqual({ left: 100, top: 44 })
  })
})
