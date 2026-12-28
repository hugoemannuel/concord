import { useScreenShareStore } from './screenShareStore'

const store = () => useScreenShareStore.getState()

describe('screenShareStore', () => {
  beforeEach(() => store().reset())

  it('guarda quem transmite e se eu estou transmitindo', () => {
    store().setSharers(['u1', 'me'])
    store().setSharing(true)
    expect(store()).toMatchObject({ sharers: ['u1', 'me'], sharing: true, watching: [] })
  })

  it('assistir uma transmissão que continua no ar mantém; quando ela acaba, a tela de assistir fecha', () => {
    store().setSharers(['u1', 'u2'])
    store().setWatching(['u1'])
    store().setSharers(['u1'])
    expect(store().watching).toEqual(['u1'])
    store().setSharers(['u2'])
    expect(store().watching).toEqual([])
  })

  it('reset zera tudo', () => {
    store().setSharers(['u1'])
    store().setSharing(true)
    store().setWatching(['u1'])
    store().reset()
    expect(store()).toMatchObject({ sharers: [], sharing: false, watching: [] })
  })

  it('abrir outra deixa a nova grande; a grande que acaba dá lugar à última; lado a lado continua lado a lado', () => {
    store().setSharers(['u1', 'u2', 'u3'])
    store().setWatching(['u1'])
    store().setWatching(['u1', 'u2'])
    store().setWatching(['u1', 'u2', 'u3'])
    expect(store().focused).toBe('u3')
    store().setSharers(['u1', 'u2'])
    expect(store().focused).toBe('u2')
    store().setFocused(null)
    store().setSharers(['u1'])
    expect(store().focused).toBeNull()
  })
})
