import type { Proposal, ProposalComment } from '../api/proposals'

/** Uma proposta em votação para os testes. */
export const proposalFixture = (over: Partial<Proposal> = {}): Proposal => ({
  id: 'p1',
  author_id: 'u1',
  author_name: 'Ana',
  title: 'Modo claro',
  description: '',
  status: 'voting',
  created_at: '2026-10-01T00:00:00Z',
  voting_ends_at: '2099-10-08T00:00:00Z',
  yes_votes: 0,
  no_votes: 0,
  comment_count: 0,
  images: [],
  ...over
})

/** Um comentário para os testes. */
export const commentFixture = (over: Partial<ProposalComment> = {}): ProposalComment => ({
  id: 'c1',
  proposal_id: 'p1',
  author_id: 'u2',
  author_name: 'Bia',
  body: 'gostei',
  created_at: '2026-10-02T12:00:00Z',
  mentions: [],
  reactions: [],
  attachments: [],
  ...over
})
