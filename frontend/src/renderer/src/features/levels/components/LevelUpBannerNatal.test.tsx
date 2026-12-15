import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ScreenCelebration } from '../hooks/useScreenCelebration'

let celebration: ScreenCelebration | null = null
vi.mock('../hooks/useScreenCelebration', () => ({ useScreenCelebration: () => celebration }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => ({ deafened: false }) } }))
vi.mock('../../call/lib/sounds', () => ({ oncePerKey: () => () => true, playSound: vi.fn() }))
vi.mock('./LevelBadge', () => ({ default: () => <i data-selo /> }))
// Tema de Natal em vigor.
vi.mock('../../settings/store/themeStore', () => ({
  useThemeStore: (pick: (s: { theme: string }) => unknown) => pick({ theme: 'natal' })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import LevelUpBanner from './LevelUpBanner'

const at = (level: number, previous = level - 1): ScreenCelebration => ({
  key: 1,
  userId: 'u1',
  level,
  previous,
  own: true
})

describe('LevelUpBanner com o tema de Natal', () => {
  beforeEach(() => {
    celebration = null
  })

  it('subida comum: confete de enfeites e gorro no selo, sem texto novo', () => {
    celebration = at(65)
    const html = renderToStaticMarkup(<LevelUpBanner />)
    for (const shape of ['flake', 'star', 'gift', 'bauble']) {
      expect(html).toContain(`natal-shape-${shape}`)
    }
    expect(html).toContain('natal-level-hat')
    expect(html).toContain('Você subiu de nível!')
    expect(html).not.toContain('rounded-[1px]')
  })

  it('nível baixo também ganha o gorro', () => {
    celebration = at(7)
    expect(renderToStaticMarkup(<LevelUpBanner />)).toContain('natal-level-hat')
  })

  it('marco e cena própria ficam como estão', () => {
    for (const level of [20, 13, 24]) {
      celebration = at(level)
      const html = renderToStaticMarkup(<LevelUpBanner />)
      expect(html).not.toContain('natal-')
    }
  })
})
