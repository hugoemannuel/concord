import { ApiError } from '../../../shared/api/client'
import { fetchNameVote, requestNameVoteInvite, suggestName, voteName, type NameVoteView } from '../api/nameVote'
import { openNameVote, useNameVoteStore } from './nameVoteStore'

jest.mock('../api/nameVote', () => ({ fetchNameVote: jest.fn(), suggestName: jest.fn(), voteName: jest.fn(), unvoteName: jest.fn(), removeName: jest.fn(), requestNameVoteInvite: jest.fn() }))

const view: NameVoteView = {
  ends_at: '2026-12-16T02:59:00Z',
  closed: false,
  options: [{ id: 's1', name: 'Toca', author_username: 'bia', votes: 1, created_at: '2026-12-01T10:00:00Z' }],
  total: 1,
  my_vote: 's1',
  my_suggestions: 0,
  can_moderate: false
}

beforeEach(() => {
  useNameVoteStore.getState().reset()
  jest.mocked(fetchNameVote).mockReset()
  jest.mocked(requestNameVoteInvite).mockReset().mockResolvedValue(undefined)
})

describe('nameVoteStore', () => {
  it('pede o convite na DM só para quem ainda não votou nem sugeriu, com a votação aberta', async () => {
    const cases: [Partial<NameVoteView>, boolean][] = [
      [{ my_vote: null, my_suggestions: 0 }, true],
      [{ my_vote: 's1', my_suggestions: 0 }, false],
      [{ my_vote: null, my_suggestions: 1 }, false],
      [{ my_vote: null, my_suggestions: 0, closed: true }, false]
    ]
    for (const [over, asks] of cases) {
      jest.mocked(requestNameVoteInvite).mockClear()
      jest.mocked(fetchNameVote).mockResolvedValueOnce({ ...view, ...over })
      await useNameVoteStore.getState().load()
      expect(jest.mocked(requestNameVoteInvite).mock.calls).toHaveLength(asks ? 1 : 0)
    }
  })

  it('convite que falha não atrapalha a votação', async () => {
    jest.mocked(requestNameVoteInvite).mockRejectedValueOnce(new Error('rede'))
    jest.mocked(fetchNameVote).mockResolvedValueOnce({ ...view, my_vote: null })
    await useNameVoteStore.getState().load()
    expect(useNameVoteStore.getState().view?.my_vote).toBeNull()
  })

  it('carrega a votação e marca quando não há nenhuma', async () => {
    jest.mocked(fetchNameVote).mockResolvedValueOnce(view)
    await useNameVoteStore.getState().load()
    expect(useNameVoteStore.getState().view).toEqual(view)
    jest.mocked(fetchNameVote).mockResolvedValueOnce(null)
    await useNameVoteStore.getState().load()
    expect(useNameVoteStore.getState().view).toBeNull()
    expect(useNameVoteStore.getState().loaded).toBe(true)
  })

  it('sugerir guarda a visão nova, mostra o retorno e vai para "Mais novos"', async () => {
    useNameVoteStore.setState({ view })
    jest.mocked(suggestName).mockResolvedValueOnce({ outcome: 'added', option_id: 's2', view: { ...view, my_suggestions: 1 } })
    const ok = await useNameVoteStore.getState().suggest('Roda')
    const s = useNameVoteStore.getState()
    expect(ok).toBe(true)
    expect(s.view?.my_suggestions).toBe(1)
    expect(s.message).toBe('“Roda” entrou na lista. Agora é com a galera!')
    expect(s.sort).toBe('new')
  })

  it('erro de limite vira texto e não perde o rascunho', async () => {
    useNameVoteStore.setState({ view })
    jest.mocked(suggestName).mockRejectedValueOnce(new ApiError(409, 'x', 'limit'))
    expect(await useNameVoteStore.getState().suggest('Roda')).toBe(false)
    expect(useNameVoteStore.getState().message).toBe('Você já sugeriu 2 nomes.')
  })

  it('409 closed marca a votação como encerrada', async () => {
    useNameVoteStore.setState({ view })
    jest.mocked(voteName).mockRejectedValueOnce(new ApiError(409, 'x', 'closed'))
    await useNameVoteStore.getState().vote('s1')
    expect(useNameVoteStore.getState().view?.closed).toBe(true)
  })

  it('evento do WS troca a contagem e mantém o meu voto', () => {
    useNameVoteStore.setState({ view })
    useNameVoteStore.getState().applyTally({
      ends_at: view.ends_at,
      closed: false,
      options: [{ ...view.options[0], votes: 5 }],
      total: 5
    })
    expect(useNameVoteStore.getState().view?.total).toBe(5)
    expect(useNameVoteStore.getState().view?.my_vote).toBe('s1')
  })

  it('evento sem a sugestão do meu voto (removida) zera o voto', () => {
    useNameVoteStore.setState({ view })
    useNameVoteStore.getState().applyTally({ ends_at: view.ends_at, closed: false, options: [], total: 0 })
    expect(useNameVoteStore.getState().view?.my_vote).toBeNull()
  })

  it('evento antes de carregar é ignorado', () => {
    useNameVoteStore.getState().applyTally({ ends_at: view.ends_at, closed: false, options: [], total: 0 })
    expect(useNameVoteStore.getState().view).toBeNull()
  })

  it('abre só se há votação; fechar não deixa abrir sozinha de novo', () => {
    expect(openNameVote()).toBe(false)
    useNameVoteStore.setState({ view })
    expect(openNameVote()).toBe(true)
    expect(useNameVoteStore.getState().open).toBe(true)
    useNameVoteStore.getState().hide()
    expect(useNameVoteStore.getState()).toMatchObject({ open: false, dismissed: view.ends_at })
  })
})
