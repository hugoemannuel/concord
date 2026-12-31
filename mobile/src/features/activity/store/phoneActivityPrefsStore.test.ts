import { PHONE_ACTIVITY_OFF } from '../lib/phoneActivityPrefs'
import { usePhoneActivityPrefsStore } from './phoneActivityPrefsStore'

const mockSaved = new Map<string, unknown>()
jest.mock('../../../shared/lib/savedJson', () => ({
  readSavedJson: (key: string) => mockSaved.get(key) ?? null,
  writeSavedJson: (key: string, value: unknown) => mockSaved.set(key, value)
}))

const store = () => usePhoneActivityPrefsStore.getState()

beforeEach(() => {
  store().use(null)
  mockSaved.clear()
})

describe('escolhas da atividade deste celular', () => {
  it('sem conta nada liga', () => {
    store().set({ games: true })
    expect(store().prefs).toEqual(PHONE_ACTIVITY_OFF)
    expect(mockSaved.size).toBe(0)
  })

  it('sair desliga; voltar com a mesma conta traz as escolhas; outra conta começa do zero', () => {
    store().use('u1')
    store().set({ games: true })
    store().noteItem('jogo', 'Free Fire')
    store().switchItem('jogo', 'Free Fire', false)
    store().use(null)
    expect(store().prefs.games).toBe(false)
    store().use('u1')
    expect(store().prefs).toMatchObject({ games: true, items: [{ name: 'Free Fire', on: false }] })
    store().use('u2')
    expect(store().prefs).toEqual(PHONE_ACTIVITY_OFF)
  })
})
