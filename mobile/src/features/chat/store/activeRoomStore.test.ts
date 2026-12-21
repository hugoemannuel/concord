import { useActiveRoomStore } from './activeRoomStore'

const state = () => useActiveRoomStore.getState()
const canal = { kind: 'channel', id: 'c1' } as const
const topico = { kind: 'channel', id: 't1' } as const

describe('activeRoomStore', () => {
  beforeEach(() => state().reset())

  it('o tópico abre por cima do canal; ao voltar, o canal é o aberto de novo', () => {
    state().enter(canal)
    state().enter(topico)
    expect(state().active).toEqual(topico)
    state().leave(topico)
    expect(state().active).toEqual(canal)
    state().leave(canal)
    expect(state().active).toBeNull()
  })

  it('trocar de tela: a nova entra antes de a velha sair', () => {
    state().enter(canal)
    state().enter(topico)
    state().leave(canal)
    expect(state().active).toEqual(topico)
  })
})
