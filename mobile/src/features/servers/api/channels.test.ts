import { request } from '../../../shared/api/client'
import { createChannel, deleteChannel, getChannelLayout, listChannels, updateChannel } from './channels'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn().mockResolvedValue({}) }))

const body = (): unknown => JSON.parse(String(jest.mocked(request).mock.calls[0][1]?.body))

beforeEach(() => jest.clearAllMocks())

describe('api de canais', () => {
  it('a lista e a organização pedem os fóruns juntas', async () => {
    await listChannels('s1')
    expect(request).toHaveBeenLastCalledWith('/servers/s1/channels?include=forum')
    await getChannelLayout('s1')
    expect(request).toHaveBeenLastCalledWith('/servers/s1/categories?include=forum')
  })

  it('criar público e sem categoria: só nome e tipo', async () => {
    await createChannel('s1', 'geral')
    expect(jest.mocked(request).mock.calls[0][0]).toBe('/servers/s1/channels')
    expect(body()).toEqual({ name: 'geral', type: 'text' })
  })

  it('criar privado numa categoria leva category_id e role_ids', async () => {
    await createChannel('s1', 'sala', 'voice', { categoryId: 'k1', private: true, roleIds: ['r1'] })
    expect(body()).toEqual({ name: 'sala', type: 'voice', category_id: 'k1', private: true, role_ids: ['r1'] })
  })

  it('privado sem cargos manda lista vazia', async () => {
    await createChannel('s1', 'x', 'text', { private: true })
    expect(body()).toEqual({ name: 'x', type: 'text', private: true, role_ids: [] })
  })

  it('editar e apagar', async () => {
    await updateChannel('s1', 'c1', { name: 'n', slowmode_seconds: 5 })
    expect(jest.mocked(request)).toHaveBeenCalledWith('/servers/s1/channels/c1', { method: 'PUT', body: JSON.stringify({ name: 'n', slowmode_seconds: 5 }) })
    await deleteChannel('s1', 'c1')
    expect(jest.mocked(request)).toHaveBeenLastCalledWith('/servers/s1/channels/c1', { method: 'DELETE' })
  })
})
