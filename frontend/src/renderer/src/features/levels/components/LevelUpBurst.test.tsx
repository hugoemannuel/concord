import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Celebration } from '../store/levelStore'

let celebrations: Record<string, Celebration> = {}
vi.mock('../store/levelStore', () => ({
  useLevelStore: (pick: (s: { celebrations: Record<string, Celebration> }) => unknown) =>
    pick({ celebrations })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import LevelUpBurst from './LevelUpBurst'

describe('LevelUpBurst', () => {
  beforeEach(() => {
    celebrations = {}
  })

  it('sem celebração, nada', () => {
    expect(renderToStaticMarkup(<LevelUpBurst userId="u1" />)).toBe('')
  })

  it('com celebração, deixa a âncora (o estouro vai num portal depois de medir)', () => {
    celebrations = { u1: { key: 1, level: 7, previous: 6 } as Celebration }
    const out = renderToStaticMarkup(<LevelUpBurst userId="u1" size={64} />)
    expect(out).toContain('pointer-events-none absolute inset-0')
  })
})
