import { PHONE_ACTIVITY_DEFAULT, PHONE_ACTIVITY_OFF } from '../lib/phoneActivityPrefs'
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

  it('sair para tudo; a conta começa ligada', () => {
    store().use('u1')
    expect(store().prefs).toEqual(PHONE_ACTIVITY_DEFAULT)
    store().use(null)
    expect(store().prefs).toEqual(PHONE_ACTIVITY_OFF)
  })

  it('quem desligou continua desligado, mesmo depois de outra conta usar o celular', () => {
    store().use('u1')
    store().answer()
    store().set({ games: false, music: false })
    store().noteItem('jogo', 'Free Fire')
    store().switchItem('jogo', 'Free Fire', false)
    store().use('u2')
    expect(store().prefs).toEqual(PHONE_ACTIVITY_DEFAULT)
    store().set({ showTime: false })
    store().use('u1')
    expect(store().prefs).toMatchObject({ told: true, games: false, music: false, showTime: true, items: [{ name: 'Free Fire', on: false }] })
  })
})
