import * as SecureStore from 'expo-secure-store'
import { SEEN_KEY, markAnnouncementSeen, readSeenAnnouncements } from './seenAnnouncements'

jest.mock('expo-secure-store')
const store = jest.mocked(SecureStore)
const memory = new Map<string, string>()

beforeEach(() => {
  memory.clear()
  store.getItemAsync.mockImplementation(async (k) => memory.get(k) ?? null)
  store.setItemAsync.mockImplementation(async (k, v) => {
    memory.set(k, v)
  })
})

describe('anúncios vistos (app)', () => {
  it('grava e lê os ids, sem repetir', async () => {
    await markAnnouncementSeen('rank-global-servidores')
    await markAnnouncementSeen('rank-global-servidores')
    expect(await readSeenAnnouncements()).toEqual(['rank-global-servidores'])
    expect(memory.get(SEEN_KEY)).toBe('["rank-global-servidores"]')
  })

  it('valor corrompido vira vazio', async () => {
    for (const raw of ['{', '"x"', '[1]']) {
      memory.set(SEEN_KEY, raw)
      expect(await readSeenAnnouncements()).toEqual([])
    }
  })

  it('storage com erro: lê vazio e gravar não quebra', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    store.getItemAsync.mockRejectedValue(new Error('keystore'))
    store.setItemAsync.mockRejectedValue(new Error('keystore'))
    expect(await readSeenAnnouncements()).toEqual([])
    await expect(markAnnouncementSeen('x')).resolves.toBeUndefined()
  })
})
