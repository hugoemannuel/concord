import { useAuthStore } from '../../auth/store/authStore'
import { rankedRecent, useRecentExpressions } from './recentExpressions'

const mockDisk = new Map<string, string>()
jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: function File(_dir: string, name: string) {
    return {
      get exists() {
        return mockDisk.has(name)
      },
      create: () => mockDisk.set(name, ''),
      writeSync: (text: string) => mockDisk.set(name, text),
      textSync: () => mockDisk.get(name)
    }
  }
}))

const login = (id: string | null) => useAuthStore.setState({ user: id ? ({ id } as never) : null })
const recent = () => useRecentExpressions.getState()

describe('usados com frequência', () => {
  beforeEach(() => {
    mockDisk.clear()
    login('eu')
    useRecentExpressions.setState({ emoji: {}, sticker: {}, userId: null })
  })

  it('guarda no aparelho, por conta, e o mais usado vem primeiro', () => {
    recent().record('emoji', '👍')
    recent().record('emoji', 'custom:e1')
    recent().record('emoji', 'custom:e1')
    recent().record('sticker', 's1')
    expect(rankedRecent(recent().emoji)).toEqual(['custom:e1', '👍'])
    login('outra')
    recent().load()
    expect(recent().emoji).toEqual({})
    login('eu')
    recent().load()
    expect(rankedRecent(recent().emoji)).toEqual(['custom:e1', '👍'])
    expect(rankedRecent(recent().sticker)).toEqual(['s1'])
  })

  it('arquivo estragado: começa de novo', () => {
    mockDisk.set('recent-expressions-eu.json', '{')
    recent().load()
    expect(recent().emoji).toEqual({})
  })
})
