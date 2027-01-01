import { describe, expect, it } from 'vitest'
import { tileAffordance } from './tileAffordance'

describe('o que dá para fazer com um bloco do mosaico', () => {
  it('na grade se arrasta; no Destaque se clica', () => {
    expect(tileAffordance('swap', false)).toMatchObject({ canDrag: true, clickToFeature: false })
    expect(tileAffordance('feature', false)).toMatchObject({ canDrag: false, clickToFeature: true })
  })

  it('o bloco que já é o destaque e a transmissão sozinha não prometem nada', () => {
    for (const still of [tileAffordance('feature', true), tileAffordance('none', false)]) {
      expect(still).toEqual({ canDrag: false, clickToFeature: false, cursor: '' })
    }
  })
})
