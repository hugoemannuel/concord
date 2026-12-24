import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/connections', () => ({ fetchConnections: vi.fn(), deleteConnection: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { error: vi.fn() } }))

import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { deleteConnection, fetchConnections, type Connection } from '../api/connections'
import { useConnectionsStore } from './connectionsStore'

const claude: Connection = {
  id: 'c1',
  client_name: 'Claude',
  client_host: 'claude.ai',
  scopes: ['perfil.ler'],
  created_at: '2026-12-20T10:00:00Z',
  last_used_at: '2026-12-23T10:00:00Z'
}
const cursor: Connection = { ...claude, id: 'c2', client_name: 'Cursor', client_host: '' }
const URL_ = 'https://app/mcp'

const st = (): ReturnType<typeof useConnectionsStore.getState> => useConnectionsStore.getState()

beforeEach(() => {
  vi.mocked(fetchConnections)
    .mockReset()
    .mockResolvedValue({ mcp_url: URL_, connections: [claude, cursor] })
  vi.mocked(deleteConnection).mockReset().mockResolvedValue(undefined)
  vi.mocked(showToast.error).mockClear()
})

describe('IAs ligadas', () => {
  it('carrega o endereço e a lista', async () => {
    const loading = st().load()
    expect(st().status).toBe('loading')
    await loading
    expect(st()).toMatchObject({ status: 'ready', mcpUrl: URL_, connections: [claude, cursor] })
  })

  it('falhou: erro, sem a lista da conta anterior', async () => {
    await st().load()
    vi.mocked(fetchConnections).mockRejectedValue(new TypeError('Failed to fetch'))
    await st().load()
    expect(st()).toMatchObject({ status: 'error', connections: [] })
  })

  it('voltar para o app atualiza sem piscar; se falhar, fica o que tinha', async () => {
    await st().load()
    vi.mocked(fetchConnections).mockResolvedValue({ mcp_url: URL_, connections: [claude] })
    const refreshing = st().refresh()
    expect(st().status).toBe('ready')
    await refreshing
    expect(st().connections).toEqual([claude])
    vi.mocked(fetchConnections).mockRejectedValue(new TypeError('Failed to fetch'))
    await st().refresh()
    expect(st()).toMatchObject({ status: 'ready', connections: [claude] })
  })

  it('desligar tira da lista só depois que o servidor confirma', async () => {
    await st().load()
    vi.mocked(deleteConnection).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await st().disconnect('c1')
    expect(st().connections).toHaveLength(2)
    expect(showToast.error).toHaveBeenCalledWith('Não deu para desligar. Tente de novo.')
    await st().disconnect('c1')
    expect(st().connections).toEqual([cursor])
  })

  it('já estava desligada (404): sai da lista sem erro', async () => {
    await st().load()
    vi.mocked(deleteConnection).mockRejectedValue(new ApiError(404, 'ligação não encontrada'))
    await st().disconnect('c2')
    expect(st().connections).toEqual([claude])
    expect(showToast.error).not.toHaveBeenCalled()
  })
})
