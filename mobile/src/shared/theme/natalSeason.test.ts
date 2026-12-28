import * as SecureStore from 'expo-secure-store'
import { DEFAULT_NATAL_PREFS, natalInUse, natalSeasonOpen, readNatalPrefs, setSeasonClock, writeNatalPrefs } from './natalSeason'

const mockKept = new Map<string, string>()
jest.mock('expo-secure-store', () => ({ getItem: jest.fn((k: string) => mockKept.get(k) ?? null), setItem: jest.fn((k: string, v: string) => void mockKept.set(k, v)) }))

const at = (...date: [number, number, number]) => setSeasonClock(() => new Date(...date))
beforeEach(() => {
  mockKept.clear()
  at(2026, 11, 20)
})
afterEach(() => setSeasonClock(null))

describe('temporada de Natal', () => {
  it('vai de 1º de dezembro a 5 de janeiro, e só nesta edição', () => {
    const open = (...date: [number, number, number]): boolean => {
      at(...date)
      return natalSeasonOpen()
    }
    expect([open(2026, 10, 30), open(2026, 11, 1), open(2027, 0, 5), open(2027, 0, 6), open(2027, 11, 20)]).toEqual([false, true, true, false, false])
  })

  it('sem relógio (os testes) fica fechada', () => {
    setSeasonClock(null)
    expect(natalInUse()).toBe(false)
  })
})

describe('o Natal vale nesta abertura?', () => {
  it('liga sozinho, sem mexer no tema salvo; desabilitar vale e a data também', () => {
    mockKept.set('salinha.theme', JSON.stringify({ preference: 'claro', theme: { scheme: 'light', colors: {} } }))
    expect(natalInUse()).toBe(true)
    writeNatalPrefs({ layer: false })
    expect(natalInUse()).toBe(false)
    writeNatalPrefs({ layer: true })
    at(2027, 0, 6)
    expect(natalInUse()).toBe(false)
    expect(JSON.parse(mockKept.get('salinha.theme')!).preference).toBe('claro')
  })

  it('quem usa Alto contraste só recebe se escolher', () => {
    mockKept.set('salinha.theme', JSON.stringify({ preference: 'high-contrast', theme: { scheme: 'dark', colors: {} } }))
    expect(natalInUse()).toBe(false)
    writeNatalPrefs({ layer: true, chosen: true })
    expect(natalInUse()).toBe(true)
  })
})

describe('preferências', () => {
  it('lixo ou campo estranho viram o padrão; gravar junta com o que já estava', () => {
    mockKept.set('salinha.natal.2026', '{"layer":"não","snow":false}')
    expect(readNatalPrefs()).toEqual({ ...DEFAULT_NATAL_PREFS, snow: false })
    writeNatalPrefs({ fun: false })
    expect(readNatalPrefs()).toEqual({ ...DEFAULT_NATAL_PREFS, snow: false, fun: false })
    mockKept.set('salinha.natal.2026', '{quebrado')
    expect(readNatalPrefs()).toEqual(DEFAULT_NATAL_PREFS)
  })

  it('armazenamento com erro não derruba a abertura', () => {
    jest.mocked(SecureStore.getItem).mockImplementationOnce(() => {
      throw new Error('bloqueado')
    })
    expect(readNatalPrefs()).toEqual(DEFAULT_NATAL_PREFS)
  })
})
