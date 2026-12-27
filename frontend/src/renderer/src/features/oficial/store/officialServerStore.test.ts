import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), join: vi.fn() }))
vi.mock('../api/officialServer', () => ({ getOfficialServer: api.get, joinOfficialServer: api.join, answerOfficialIntro: vi.fn() }))

import { useOfficialServerStore } from './officialServerStore'

beforeEach(() => useOfficialServerStore.getState().reset())

describe('officialServerStore', () => {
  it('sem resposta, segue como se não houvesse janela', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.get.mockRejectedValue(new Error('fora do ar'))
    await useOfficialServerStore.getState().load()
    expect(useOfficialServerStore.getState()).toMatchObject({ server: null, checked: true })
  })

  it('a resposta que chega depois de sair da conta não vale para a próxima', async () => {
    let reply: (v: unknown) => void = () => {}
    api.get.mockReturnValue(new Promise((resolve) => (reply = resolve)))
    const loading = useOfficialServerStore.getState().load()
    useOfficialServerStore.getState().reset()
    reply({ server_id: 's1', intro_pending: true })
    await loading
    expect(useOfficialServerStore.getState()).toMatchObject({ server: null, checked: false })
  })

  it('entrar vence a leitura que já estava a caminho', async () => {
    let reply: (v: unknown) => void = () => {}
    api.get.mockReturnValue(new Promise((resolve) => (reply = resolve)))
    api.join.mockResolvedValue({ server_id: 's1', is_member: true })
    const loading = useOfficialServerStore.getState().load()
    await useOfficialServerStore.getState().join()
    reply({ server_id: 's1', is_member: false })
    await loading
    expect(useOfficialServerStore.getState().server?.is_member).toBe(true)
  })
})
