import { createProposalComment, deleteProposalComment, listProposalComments, reactToProposalComment, unreactProposalComment } from '../api/proposals'
import { commentFixture as comment } from '../lib/proposalFixture'
import { useCommentStore } from './commentStore'

jest.mock('expo-secure-store')
jest.mock('../api/proposals')

const store = () => useCommentStore.getState()
const bodies = () => store().byProposal.p1?.map((c) => c.body)

beforeEach(async () => {
  jest.resetAllMocks()
  store().reset()
  jest.mocked(listProposalComments).mockResolvedValue([comment()])
  await store().load('p1')
})

describe('commentStore', () => {
  it('comentar entra uma vez só, mesmo com o evento do tempo real', async () => {
    const mine = comment({ id: 'c2', body: 'eu também' })
    jest.mocked(createProposalComment).mockResolvedValue(mine)
    await store().add('p1', { body: 'eu também', mentions: ['u9'], replyToId: 'c1' })
    store().handleWsEvent({ type: 'proposal:comment_create', payload: mine })
    expect(createProposalComment).toHaveBeenCalledWith('p1', 'eu também', ['u9'], 'c1', [])
    expect(bodies()).toEqual(['gostei', 'eu também'])
  })

  it('reagir e tirar a reação trocam o comentário pelo do servidor', async () => {
    jest.mocked(reactToProposalComment).mockResolvedValue(comment({ body: 'com' }))
    jest.mocked(unreactProposalComment).mockResolvedValue(comment({ body: 'sem' }))
    await store().react('p1', 'c1', '👍', true)
    expect(bodies()).toEqual(['com'])
    await store().react('p1', 'c1', '👍', false)
    expect(bodies()).toEqual(['sem'])
  })

  it('apagar tira da lista, aqui ou pelo tempo real', async () => {
    jest.mocked(deleteProposalComment).mockResolvedValue(undefined)
    await store().remove('p1', 'c1')
    expect(bodies()).toEqual([])
    store().handleWsEvent({ type: 'proposal:comment_create', payload: comment({ id: 'c3' }) })
    store().handleWsEvent({ type: 'proposal:comment_delete', payload: { id: 'c3', proposal_id: 'p1' } })
    expect(bodies()).toEqual([])
  })

  it('evento de proposta nunca aberta não cria lista pela metade; proposta apagada esquece a dela', () => {
    store().handleWsEvent({ type: 'proposal:comment_create', payload: comment({ proposal_id: 'p9' }) })
    expect(store().byProposal.p9).toBeUndefined()
    store().handleWsEvent({ type: 'proposal:delete', payload: { id: 'p1' } })
    expect(store().byProposal.p1).toBeUndefined()
  })
})
