import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ fetchAvisos: vi.fn() }))
vi.mock('../api/avisos', async (original) => ({ ...(await original<typeof import('../api/avisos')>()), ...api }))

import { useAvisosStore } from './avisosStore'

const a = { id: 'a' }

describe('avisosStore', () => {
  beforeEach(() => {
    useAvisosStore.getState().reset()
    api.fetchAvisos.mockReset()
  })

  it('carrega a lista e se a pessoa pode enviar', async () => {
    api.fetchAvisos.mockResolvedValue({ announcements: [a], can_manage: true })
    await useAvisosStore.getState().load()
    expect(useAvisosStore.getState()).toMatchObject({ list: [a], canManage: true, loaded: true })
  })

  it('sem rede ou servidor antigo fica com o que tinha', async () => {
    api.fetchAvisos.mockRejectedValue(new Error('404'))
    await useAvisosStore.getState().load()
    expect(useAvisosStore.getState()).toMatchObject({ list: [], canManage: false, loaded: false })
  })

  it('o aviso do WS troca a lista na hora e não mexe na permissão', () => {
    useAvisosStore.setState({ canManage: true })
    useAvisosStore.getState().handleWsEvent({ type: 'aviso:update', payload: { announcements: [a] } } as never)
    expect(useAvisosStore.getState()).toMatchObject({ list: [a], canManage: true })
    useAvisosStore.getState().handleWsEvent({ type: 'aviso:update', payload: null } as never)
    expect(useAvisosStore.getState().list).toEqual([])
  })

  it('ignora os outros eventos', () => {
    useAvisosStore.setState({ list: [a] as never })
    useAvisosStore.getState().handleWsEvent({ type: 'apoio:update', payload: {} } as never)
    expect(useAvisosStore.getState().list).toEqual([a])
  })
})
