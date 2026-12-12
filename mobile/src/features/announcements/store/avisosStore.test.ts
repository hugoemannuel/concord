jest.mock('../api/avisos', () => ({ ...jest.requireActual('../api/avisos'), fetchAvisos: jest.fn() }))

import { fetchAvisos, type Aviso } from '../api/avisos'
import { useAvisosStore } from './avisosStore'

const a = { id: 'a' } as Aviso

beforeEach(() => useAvisosStore.getState().reset())

describe('avisosStore', () => {
  it('carrega; sem rede fica com o que tinha', async () => {
    jest.mocked(fetchAvisos).mockResolvedValueOnce([a]).mockRejectedValueOnce(new Error('rede'))
    await useAvisosStore.getState().load()
    await useAvisosStore.getState().load()
    expect(useAvisosStore.getState().list).toEqual([a])
  })

  it('resposta atrasada do GET não apaga o que chegou pelo WS', async () => {
    let answer = (_: Aviso[]): void => {}
    jest.mocked(fetchAvisos).mockReturnValueOnce(new Promise((r) => (answer = r)))
    const loading = useAvisosStore.getState().load()
    useAvisosStore.getState().handleWsEvent({ type: 'aviso:update', payload: { announcements: [a] } } as never)
    answer([])
    await loading
    expect(useAvisosStore.getState().list).toEqual([a])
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
