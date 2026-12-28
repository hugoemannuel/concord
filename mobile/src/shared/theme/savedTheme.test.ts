import * as SecureStore from 'expo-secure-store'
import { readSavedTheme, writeSavedTheme, type SavedTheme } from './savedTheme'

const store = new Map<string, string>()
jest.mock('expo-secure-store', () => ({ getItem: jest.fn(), setItem: jest.fn() }))

const extras = { shape: { radius: 140, density: 'normal', font: 'fredoka' }, chat: { color: '#111111' }, side: { color: '#222222' } }
const custom: SavedTheme = { preference: 'custom-abc', theme: { scheme: 'dark', colors: { bgPrimary: '#111111' }, extras } }

describe('tema salvo no aparelho', () => {
  beforeEach(() => {
    store.clear()
    jest.mocked(SecureStore.getItem).mockImplementation((key) => store.get(key) ?? null)
    jest.mocked(SecureStore.setItem).mockImplementation((key, value) => void store.set(key, value))
  })

  it('volta igual, com o que o tema próprio tem além das cores', () => {
    writeSavedTheme(custom)
    expect(readSavedTheme()).toEqual(custom)
  })

  it('trocar para um tema pronto apaga a forma e o fundo do anterior', () => {
    writeSavedTheme(custom)
    const plain: SavedTheme = { preference: 'claro', theme: { scheme: 'light', colors: { bgPrimary: '#ffffff' } } }
    writeSavedTheme(plain)
    expect(readSavedTheme()).toEqual(plain)
    writeSavedTheme(null)
    expect(readSavedTheme()).toBeNull()
  })

  it('lixo guardado não derruba a abertura', () => {
    store.set('salinha.theme', '{"preference":')
    expect(readSavedTheme()).toBeNull()
    writeSavedTheme(custom)
    store.set('salinha.theme.extras', '{"shape":{}}')
    expect(readSavedTheme()?.theme.extras).toBeUndefined()
  })
})
