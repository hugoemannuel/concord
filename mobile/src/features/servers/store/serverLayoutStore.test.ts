import { useToastStore } from '../../../shared/store/toastStore'
import { getServerLayout, saveServerLayout } from '../api/serverLayout'
import type { RailLayoutItem } from '../lib/serverRailLayout'
import { useServerLayoutStore } from './serverLayoutStore'

jest.mock('../api/serverLayout', () => ({ getServerLayout: jest.fn(), saveServerLayout: jest.fn() }))

const srv = (id: string): RailLayoutItem => ({ kind: 'server', server_id: id })
const state = () => useServerLayoutStore.getState()

describe('serverLayoutStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    state().reset()
    useToastStore.setState({ current: null })
  })

  it('recusada: volta à ordem de antes e avisa', async () => {
    useServerLayoutStore.setState({ items: [srv('a'), srv('b')] })
    jest.mocked(saveServerLayout).mockRejectedValueOnce(new Error('x'))
    const saving = state().save([srv('b'), srv('a')])
    expect(state().items).toEqual([srv('b'), srv('a')])
    await saving
    expect(state().items).toEqual([srv('a'), srv('b')])
    expect(useToastStore.getState().current?.text).toBe('Não foi possível salvar a ordem dos servidores.')
  })

  it('saiu da conta com a leitura no ar: a resposta não entra', async () => {
    let answer: (items: RailLayoutItem[]) => void = () => {}
    jest.mocked(getServerLayout).mockReturnValueOnce(new Promise((r) => (answer = r)))
    const loading = state().load()
    state().reset()
    answer([srv('a')])
    await loading
    expect(state().items).toEqual([])
  })

  it('mudou em outro aparelho: chega pelo WebSocket', () => {
    state().handleWsEvent({ type: 'server:layout', payload: { items: [srv('z')] } })
    expect(state().items).toEqual([srv('z')])
  })
})
