import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomTheme } from '../../appearance/lib/customThemes'
import { PRESET_SEEDS } from '../../appearance/lib/presetSeeds'

const state = vi.hoisted(() => ({
  applied: 'escuro',
  themes: [] as CustomTheme[],
  writeStyleSheet: vi.fn(),
  cleanups: [] as Array<() => void>
}))

vi.mock('react', () => ({
  useMemo: <T,>(fn: () => T): T => fn(),
  useEffect: (fn: () => void | (() => void)): void => {
    const cleanup = fn()
    if (cleanup) state.cleanups.push(cleanup)
  }
}))
vi.mock('../../../shared/lib/config', () => ({ API_BASE_URL: 'https://api.salinha.test' }))
vi.mock('../../appearance/lib/themeStyleSheet', () => ({ writeStyleSheet: state.writeStyleSheet }))
vi.mock('../../appearance/store/customThemesStore', () => ({
  useCustomThemesStore: (select: (s: unknown) => unknown) => select({ themes: state.themes })
}))
vi.mock('../../settings/store/themeStore', () => ({
  useThemeStore: (select: (s: unknown) => unknown) => select({ theme: state.applied })
}))

import { useLookPreview } from './useLookPreview'

function lastCss(): string {
  const calls = state.writeStyleSheet.mock.calls
  return calls.length ? String(calls[calls.length - 1][1]) : ''
}

beforeEach(() => {
  state.applied = 'escuro'
  state.themes = []
  state.cleanups = []
  state.writeStyleSheet.mockClear()
})

describe('useLookPreview (#1007)', () => {
  it('na prévia do fundo, não altera raio, espaço nem fonte do tema padrão', () => {
    const look = useLookPreview({ starter: 'pessego', image: '', dim: 50 })

    expect(look.themeKey).toBe('custom-server-preview')
    const css = lastCss()
    expect(css).toContain('#c2410c')
    expect(css).not.toContain('--radius')
    expect(css).not.toContain('--spacing')
    expect(css).not.toContain('--font-sans')
  })

  it('mantém a forma do tema próprio da pessoa na prévia', () => {
    state.applied = 'custom-meu'
    state.themes = [
      {
        id: 'meu',
        name: 'Meu',
        ...PRESET_SEEDS['escuro'],
        radius: 140,
        density: 'compact',
        font: 'serif'
      }
    ]
    useLookPreview({ starter: 'grafite', image: '', dim: 50 })

    const css = lastCss()
    expect(css).toContain('--radius-lg: 0.7rem;')
    expect(css).toContain('--spacing: 0.225rem;')
    expect(css).toContain('--font-sans: Georgia')
  })

  it('sem fundo escolhido, limpa a prévia e devolve o tema da pessoa', () => {
    const look = useLookPreview({ starter: '', image: '', dim: 50 })
    expect(look.themeKey).toBe('escuro')
    expect(lastCss()).toBe('')
  })
})
