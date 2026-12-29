import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CustomTheme } from '../../appearance/lib/customThemes'
import { PRESET_SEEDS } from '../../appearance/lib/presetSeeds'
import type { ServerTheme } from '../api/serverProfile'

const state = vi.hoisted(() => ({
  profileTheme: undefined as ServerTheme | undefined,
  enabled: true,
  editing: false,
  inSettings: false,
  applied: 'escuro',
  themes: [] as CustomTheme[],
  writeStyleSheet: vi.fn(),
  setThemePreview: vi.fn(),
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
vi.mock('../../appearance/store/themeEditorStore', () => ({
  selectDraft: (s: { draft: unknown }) => s.draft,
  useThemeEditorStore: (select: (s: unknown) => unknown) => select({ draft: state.editing ? {} : null })
}))
vi.mock('../../settings/store/themeStore', () => ({
  setThemePreview: state.setThemePreview,
  useThemeStore: (select: (s: unknown) => unknown) => select({ theme: state.applied })
}))
vi.mock('../../settings/store/settingsStore', () => ({
  useSettingsStore: (select: (s: unknown) => unknown) => select({ open: state.inSettings })
}))
vi.mock('../store/serverThemePrefStore', () => ({
  useServerThemePrefStore: (select: (s: unknown) => unknown) => select({ enabled: state.enabled })
}))
vi.mock('./useServerProfile', () => ({
  useServerProfile: () => (state.profileTheme ? { theme: state.profileTheme } : undefined)
}))

import { useServerThemeEffect } from './useServerThemeEffect'

function lastCss(): string {
  const calls = state.writeStyleSheet.mock.calls
  return calls.length ? String(calls[calls.length - 1][1]) : ''
}

beforeEach(() => {
  state.profileTheme = undefined
  state.enabled = true
  state.editing = false
  state.inSettings = false
  state.applied = 'escuro'
  state.themes = []
  state.cleanups = []
  state.writeStyleSheet.mockClear()
  state.setThemePreview.mockClear()
})

describe('useServerThemeEffect (#1007)', () => {
  it.each([
    ['pessego', '#c2410c'],
    ['grafite', '#52525b'],
    ['aurora', '#15803d'],
    ['branco-vermelho', '#dc2626']
  ])('o tema %s troca só o visual sem mexer em raio, espaço ou fonte', (starter, accent) => {
    state.profileTheme = { starter, image: '', dim: 50 }
    useServerThemeEffect('s1')

    const css = lastCss()
    expect(css).toContain(accent)
    expect(css).not.toContain('--radius')
    expect(css).not.toContain('--spacing')
    expect(css).not.toContain('--font-sans')
    expect(state.setThemePreview).toHaveBeenCalledWith(expect.objectContaining({ key: 'custom-server' }))
  })

  it('mantém a forma do tema próprio da pessoa mesmo com um fundo de servidor', () => {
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
    state.profileTheme = { starter: 'pessego', image: '', dim: 50 }
    useServerThemeEffect('s1')

    const css = lastCss()
    expect(css).toContain('--radius-lg: 0.7rem;')
    expect(css).toContain('--spacing: 0.225rem;')
    expect(css).toContain('--font-sans: Georgia')
    expect(css).not.toContain('--spacing: 0.275rem;')
  })

  it('não aplica quando desligado, editando tema ou nas Configurações do app', () => {
    state.profileTheme = { starter: 'pessego', image: '', dim: 50 }

    state.enabled = false
    useServerThemeEffect('s1')
    state.enabled = true

    state.editing = true
    useServerThemeEffect('s1')
    state.editing = false

    state.inSettings = true
    useServerThemeEffect('s1')

    expect(state.writeStyleSheet).not.toHaveBeenCalled()
    expect(state.setThemePreview).not.toHaveBeenCalled()
  })

  it('limpa o estilo e a prévia ao desmontar', () => {
    state.profileTheme = { starter: 'oceano', image: '', dim: 50 }
    useServerThemeEffect('s1')
    state.cleanups.forEach((fn) => fn())

    expect(state.setThemePreview).toHaveBeenLastCalledWith(null)
    expect(state.writeStyleSheet).toHaveBeenLastCalledWith('salinha-server-theme', '')
  })
})
