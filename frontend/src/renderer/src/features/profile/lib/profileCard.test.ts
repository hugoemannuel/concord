import { describe, expect, it } from 'vitest'
import {
  cardPlacementStyle,
  formatMemberSince,
  isCardMenu,
  keepsCardOpen,
  placeProfileCard,
  typingIn
} from './profileCard'

const card = { width: 300, height: 360 }
const viewport = { width: 1280, height: 800 }

describe('placeProfileCard', () => {
  it('lista de membros (direita): abre à esquerda do item', () => {
    const anchor = { top: 100, left: 1040, right: 1270, bottom: 144 }
    expect(placeProfileCard(anchor, 'left', card, viewport)).toEqual({ left: 732, top: 100 })
  })

  it('canal de voz (esquerda): abre à direita do item', () => {
    const anchor = { top: 300, left: 80, right: 310, bottom: 328 }
    expect(placeProfileCard(anchor, 'right', card, viewport)).toEqual({ left: 318, top: 300 })
  })

  it('sem espaço no lado preferido, vai para o outro', () => {
    const anchor = { top: 100, left: 20, right: 200, bottom: 130 }
    expect(placeProfileCard(anchor, 'left', card, viewport).left).toBe(208)
  })

  it('nunca passa da parte de baixo nem de cima da janela', () => {
    const low = { top: 760, left: 1040, right: 1270, bottom: 790 }
    expect(placeProfileCard(low, 'left', card, viewport).top).toBe(800 - 360 - 8)
    const tiny = placeProfileCard(low, 'left', card, { width: 1280, height: 300 })
    expect(tiny.top).toBe(8)
  })
})

describe('formatMemberSince', () => {
  it('formata a data e ignora vazio/inválido', () => {
    expect(formatMemberSince('2026-10-25T12:00:00Z')).toMatch(/2026/)
    expect(formatMemberSince(undefined)).toBeNull()
    expect(formatMemberSince('xx')).toBeNull()
  })
})

describe("placeProfileCard 'top' (barra de baixo)", () => {
  const card = { width: 300, height: 400 }
  const viewport = { width: 1280, height: 720 }

  it('abre acima do item, alinhado à esquerda', () => {
    const anchor = { top: 670, bottom: 710, left: 80, right: 230 }
    expect(placeProfileCard(anchor, 'top', card, viewport)).toEqual({ left: 80, top: 262 })
  })

  it('sem espaço em cima, abre embaixo', () => {
    const anchor = { top: 100, bottom: 140, left: 80, right: 230 }
    expect(placeProfileCard(anchor, 'top', card, viewport).top).toBe(148)
  })

  it('fica dentro da janela', () => {
    const anchor = { top: 300, bottom: 340, left: 1200, right: 1270 }
    const pos = placeProfileCard(anchor, 'top', card, { width: 1280, height: 360 })
    expect(pos.left).toBe(1280 - 300 - 8)
    expect(pos.top).toBeGreaterThanOrEqual(8)
  })
})

describe('keepsCardOpen', () => {
  const inside = { contains: () => true }
  const outside = { contains: () => false }
  it('clique no cartão ou no item que abriu não fecha', () => {
    expect(keepsCardOpen({}, inside, undefined)).toBe(true)
    expect(keepsCardOpen({}, outside, inside)).toBe(true)
  })
  it('clique num menu de contexto aberto do cartão não fecha', () => {
    expect(keepsCardOpen({ closest: () => ({}) }, null, undefined)).toBe(true)
  })
  it('clique fora fecha', () => {
    expect(keepsCardOpen({ closest: () => null }, outside, outside)).toBe(false)
    expect(keepsCardOpen({}, null, undefined)).toBe(false)
  })
})

describe('typingIn', () => {
  const inside = { contains: () => true }
  it('o campo de texto com foco dentro do cartão, e nada mais', () => {
    const note = { tagName: 'TEXTAREA' }
    expect(typingIn(inside, note)).toBe(note)
    expect(typingIn(inside, { tagName: 'INPUT' })).not.toBeNull()
    expect(typingIn(inside, { tagName: 'BUTTON' })).toBeNull()
    expect(typingIn({ contains: () => false }, note)).toBeNull()
    expect(typingIn(null, note)).toBeNull()
    expect(typingIn(inside, null)).toBeNull()
  })
})

describe('isCardMenu', () => {
  it('só o menu aberto pelo cartão da mesma pessoa', () => {
    expect(isCardMenu({ userId: 'u1', anchorEl: {} }, 'u1')).toBe(true)
    expect(isCardMenu({ userId: 'u1' }, 'u1')).toBe(false)
    expect(isCardMenu({ userId: 'u2', anchorEl: {} }, 'u1')).toBe(false)
    expect(isCardMenu(null, 'u1')).toBe(false)
  })
})

describe('cardPlacementStyle', () => {
  it('antes de medir: escondido fora da tela', () => {
    expect(cardPlacementStyle(null)).toMatchObject({ left: -9999, top: 0, visibility: 'hidden' })
  })
  it('medido: na posição e visível', () => {
    expect(cardPlacementStyle({ left: 10, top: 20 })).toEqual({
      width: 300,
      left: 10,
      top: 20,
      visibility: 'visible',
      position: 'fixed'
    })
  })
})
