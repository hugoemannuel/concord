import { reloadAppAsync } from 'expo'
import * as SecureStore from 'expo-secure-store'
import { savedTheme } from '../../../shared/theme/savedTheme'
import { applyTheme, currentPreference, refreshSavedTheme } from './applyTheme'
import { newCustomTheme } from './customThemes'
import { PRESET_SEEDS } from './presetSeeds'

jest.mock('expo', () => ({ reloadAppAsync: jest.fn(() => Promise.resolve()) }))
jest.mock('expo-secure-store', () => {
  const kept = new Map<string, string>()
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }
})

const mine = { ...newCustomTheme(PRESET_SEEDS.forest, []), id: 'abc' }
beforeEach(() => {
  SecureStore.setItem('salinha.theme', 'null')
  jest.mocked(reloadAppAsync).mockClear()
})

describe('applyTheme', () => {
  it('sem escolha é o Escuro; lixo salvo também', () => {
    expect(currentPreference()).toBe('escuro')
    SecureStore.setItem('salinha.theme', '{quebrado')
    expect(savedTheme()).toBeNull()
  })

  it('grava as cores e reinicia', async () => {
    await applyTheme('claro', [])
    expect(currentPreference()).toBe('claro')
    expect(savedTheme()?.scheme).toBe('light')
    expect(reloadAppAsync).toHaveBeenCalledTimes(1)
  })

  it('tema próprio que não existe não troca nada', async () => {
    await applyTheme('custom-nada', [])
    expect(reloadAppAsync).not.toHaveBeenCalled()
  })

  it('editado em outro aparelho atualiza as cores salvas; apagado volta ao padrão', async () => {
    await applyTheme('custom-abc', [mine])
    const before = savedTheme()?.colors.bgPrimary
    refreshSavedTheme([{ ...mine, background: '#000033' }])
    expect(savedTheme()?.colors.bgPrimary).not.toBe(before)
    refreshSavedTheme([])
    expect(currentPreference()).toBe('escuro')
  })
})
