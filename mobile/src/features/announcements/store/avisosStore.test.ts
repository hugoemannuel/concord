jest.mock('../api/avisos', () => ({ ...jest.requireActual('../api/avisos'), fetchAvisos: jest.fn() }))

import { fetchAvisos, type Aviso, type AvisosView } from '../api/avisos'
import { useAvisosStore } from './avisosStore'

const a = { id: 'a' } as Aviso
const view = (announcements: Aviso[], can_manage = false): AvisosView => ({ announcements, can_manage })

beforeEach(() => useAvisosStore.getState().reset())

describe('avisosStore', () => {
  it('carrega; sem rede fica com o que tinha', async () => {
    jest.mocked(fetchAvisos).mockResolvedValueOnce(view([a])).mockRejectedValueOnce(new Error('rede'))
    await useAvisosStore.getState().load()
    await useAvisosStore.getState().load()
    expect(useAvisosStore.getState().list).toEqual([a])
  })

  it('resposta atrasada do GET não apaga o que chegou pelo WS', async () => {
    let answer = (_: AvisosView): void => {}
    jest.mocked(fetchAvisos).mockReturnValueOnce(new Promise((r) => (answer = r)))
    const loading = useAvisosStore.getState().load()
    useAvisosStore.getState().handleWsEvent({ type: 'aviso:update', payload: { announcements: [a] } } as never)
    answer(view([], true))
    await loading
    // A lista do WS fica, e o sinal de que a conta é do time não se perde.
    expect(useAvisosStore.getState()).toMatchObject({ list: [a], canManage: true })
  })

  it('guarda se a conta é do time; sem rede não esquece, e ao sair da conta esquece', async () => {
    jest.mocked(fetchAvisos).mockResolvedValueOnce(view([], true)).mockRejectedValueOnce(new Error('rede'))
    await useAvisosStore.getState().load()
    await useAvisosStore.getState().load()
    expect(useAvisosStore.getState().canManage).toBe(true)
    useAvisosStore.getState().reset()
    expect(useAvisosStore.getState().canManage).toBe(false)
  })

  it('a resposta de quem já saiu da conta não abre a área do time para a próxima', async () => {
    let answer = (_: AvisosView): void => {}
    jest.mocked(fetchAvisos).mockReturnValueOnce(new Promise((r) => (answer = r)))
    const loading = useAvisosStore.getState().load()
    useAvisosStore.getState().reset()
    answer(view([a], true))
    await loading
    expect(useAvisosStore.getState()).toMatchObject({ list: [], canManage: false })
  })

  it('o aviso do WS troca a lista na hora; os outros eventos não', () => {
    const { handleWsEvent } = useAvisosStore.getState()
    handleWsEvent({ type: 'aviso:update', payload: { announcements: [a] } } as never)
    handleWsEvent({ type: 'apoio:update', payload: {} } as never)
    expect(useAvisosStore.getState().list).toEqual([a])
    handleWsEvent({ type: 'aviso:update', payload: null } as never)
    expect(useAvisosStore.getState().list).toEqual([])
  })
})
