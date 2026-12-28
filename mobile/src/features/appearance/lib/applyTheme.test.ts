import { reloadAppAsync } from 'expo'
import * as SecureStore from 'expo-secure-store'
import { setBackgroundColorAsync } from 'expo-system-ui'
import { natalInUse, setSeasonClock, writeNatalPrefs } from '../../../shared/theme/natalSeason'
import { savedTheme } from '../../../shared/theme/savedTheme'
import { colors } from '../../../shared/theme/tokens'
import { applyTheme, currentPreference, paintNativeNow, refreshSavedTheme, savedPreference, switchNatal } from './applyTheme'
import { newCustomTheme } from './customThemes'
import { PRESET_SEEDS } from './presetSeeds'

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn(() => Promise.resolve()) }))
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

  // Regressão: trocar de tema mostrava a tela toda branca até o app reabrir.
  it('ao abrir, o fundo do Android fica na cor do tema', () => {
    paintNativeNow()
    expect(setBackgroundColorAsync).toHaveBeenCalledWith(colors.bgApp)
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

  describe('na temporada de Natal', () => {
    beforeEach(async () => {
      await applyTheme('claro', [])
      writeNatalPrefs({ layer: true, chosen: false })
      setSeasonClock(() => new Date(2026, 11, 20))
    })
    afterEach(() => setSeasonClock(null))

    it('o Natal fica por cima da escolha guardada; voltar devolve o tema de antes', async () => {
      expect([currentPreference(), savedPreference()]).toEqual(['natal', 'claro'])
      await switchNatal(false)
      expect(currentPreference()).toBe('claro')
      await applyTheme('natal', [])
      expect([currentPreference(), savedPreference()]).toEqual(['natal', 'claro'])
    })

    it('escolher outro tema desliga o Natal, mesmo saindo do Alto contraste', async () => {
      await applyTheme('high-contrast', [])
      writeNatalPrefs({ layer: true, chosen: false })
      await applyTheme('forest', [])
      expect(natalInUse()).toBe(false)
      expect(currentPreference()).toBe('forest')
    })
  })
})
